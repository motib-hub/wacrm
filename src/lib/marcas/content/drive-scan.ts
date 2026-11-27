import { dateFromName, monthFromFolderName } from './drive-dates';
import { FOLDER_MIME, isMediaFile, listFolder, mapLimited, readTextFile, toMedia, type DriveFile } from './drive-api';
import { cleanManualNote, isManualNoteName } from './manual';
import type { DriveFeedFolder, DriveFeedNumbered, DriveStoryDay } from './merge';

/**
 * Finds a brand's dated material under its Instagram folder:
 *   <root>/Feed/<NN. Mes>/<DD-MM[. título]>/   → one feed piece per folder
 *   <root>/Feed/<NN. Mes>/<DD-MM[. título]>.mp4 → or per loose dated file
 *   <root>/Feed/<NN. Mes>/<NN>.mp4             → Nth feed piece of the month (see merge.ts)
 *   <root>/Stories/<NN. Mes>/<DD-MM. NN>.jpg   → that day's stories
 *   <root>/Stories/<AAAA-MM-DD …>/             → Motib's layout
 * Only month folders inside the requested window are opened.
 */

const FEED = /^feed$/i;
const STORIES = /^(stories|historias)$/i;
const CONCURRENCY = 5;

interface Window {
  from: string;
  to: string;
}

const folderUrl = (id: string) => `https://drive.google.com/drive/folders/${id}`;
const inWindow = (date: string, w: Window) => date >= w.from && date <= w.to;

/** The year a month folder belongs to, given the window it must fall in. */
function yearForMonth(month: number, w: Window): number | null {
  const [fy, fm] = w.from.split('-').map(Number);
  const [ty, tm] = w.to.split('-').map(Number);
  for (let y = fy; y <= ty; y++) {
    const start = y === fy ? fm : 1;
    const end = y === ty ? tm : 12;
    if (month >= start && month <= end) return y;
  }
  return null;
}

interface DatedEntry {
  file: DriveFile;
  date: string;
  rest: string;
  /** Folder the entry sits in (month folder or the section root). */
  parentId: string;
}

/** "01.mp4", "02 reel.mp4" → 1, 2: a loose file numbered, not dated. */
function ordinalFromName(name: string): number | null {
  const m = name.replace(/\.[a-z0-9]{2,4}$/i, '').trim().match(/^(\d{1,2})(?:[\s._-]+\D.*)?$/);
  return m && Number(m[1]) > 0 ? Number(m[1]) : null;
}

interface NumberedEntry {
  file: DriveFile;
  month: string; // YYYY-MM
  n: number;
}

/** Dated children of a section, opening only the month folders in the window. */
async function datedEntries(sectionId: string, w: Window): Promise<{ dated: DatedEntry[]; numbered: NumberedEntry[] }> {
  const top = await listFolder(sectionId);
  const out: DatedEntry[] = [];
  const numbered: NumberedEntry[] = [];
  const months: { id: string; year: number; month: number }[] = [];
  for (const f of top) {
    const month = f.mimeType === FOLDER_MIME ? monthFromFolderName(f.name) : null;
    if (month) {
      const year = yearForMonth(month, w);
      if (year) months.push({ id: f.id, year, month });
      continue;
    }
    const d = dateFromName(f.name);
    if (d && inWindow(d.date, w)) out.push({ file: f, ...d, parentId: sectionId });
  }
  const nested = await mapLimited(months, CONCURRENCY, async (m) =>
    (await listFolder(m.id)).flatMap((f) => {
      const d = dateFromName(f.name, m.year);
      if (d) return inWindow(d.date, w) ? [{ file: f, ...d, parentId: m.id }] : [];
      const n = f.mimeType !== FOLDER_MIME && isMediaFile(f) ? ordinalFromName(f.name) : null;
      if (n) numbered.push({ file: f, month: `${m.year}-${String(m.month).padStart(2, '0')}`, n });
      return [];
    }),
  );
  return { dated: [...out, ...nested.flat()], numbered };
}

export async function scanInstagramFolder(
  rootId: string,
  w: Window,
): Promise<{ feedFolders: DriveFeedFolder[]; feedNumbered: DriveFeedNumbered[]; storyDays: DriveStoryDay[] }> {
  const root = await listFolder(rootId);
  const feedRoot = root.find((f) => f.mimeType === FOLDER_MIME && FEED.test(f.name.trim()));
  const storiesRoot = root.find((f) => f.mimeType === FOLDER_MIME && STORIES.test(f.name.trim()));

  const none: { dated: DatedEntry[]; numbered: NumberedEntry[] } = { dated: [], numbered: [] };
  const [feed, stories] = await Promise.all([
    feedRoot ? datedEntries(feedRoot.id, w) : Promise.resolve(none),
    storiesRoot ? datedEntries(storiesRoot.id, w) : Promise.resolve(none),
  ]);
  const storyEntries = stories.dated;

  // A feed piece is a dated folder or, when the team skips the folder, a dated file.
  const feedFolders: DriveFeedFolder[] = feed.dated.flatMap((e) => {
    if (e.file.mimeType === FOLDER_MIME) return [{ id: e.file.id, date: e.date, title: e.rest }];
    return isMediaFile(e.file) ? [{ id: e.file.id, date: e.date, title: e.rest, media: toMedia(e.file) }] : [];
  });
  const feedNumbered: DriveFeedNumbered[] = feed.numbered
    .map((e) => ({ month: e.month, n: e.n, media: toMedia(e.file) }))
    .sort((a, b) => a.month.localeCompare(b.month) || a.n - b.n);

  // Stories: loose dated files group by day; dated folders contribute their files.
  const days = new Map<string, DriveStoryDay>();
  const add = (date: string, media: ReturnType<typeof toMedia>[], url: string) => {
    const day = days.get(date) ?? { date, media: [], folderUrl: url };
    day.media.push(...media);
    days.set(date, day);
  };
  for (const e of storyEntries) {
    if (e.file.mimeType !== FOLDER_MIME && isMediaFile(e.file)) add(e.date, [toMedia(e.file)], folderUrl(e.parentId));
  }
  const dayFolders = storyEntries.filter((e) => e.file.mimeType === FOLDER_MIME);
  const listed = await mapLimited(dayFolders, CONCURRENCY, async (e) => {
    const all = await listFolder(e.file.id);
    const files = all.filter(isMediaFile).map(toMedia);
    // The how-to is read only on days that have something to upload by hand.
    const noteFile = files.some((m) => m.manual) ? all.find((f) => isManualNoteName(f.name)) : undefined;
    const note = noteFile ? await readTextFile(noteFile.id).then(cleanManualNote, () => '') : '';
    return { e, files, note };
  });
  for (const { e, files, note } of listed) {
    add(e.date, files, folderUrl(e.file.id));
    if (note) days.get(e.date)!.note = note;
  }

  const storyDays = [...days.values()].map((d) => ({ ...d, media: d.media.sort((a, b) => a.name.localeCompare(b.name)) }));
  return { feedFolders, feedNumbered, storyDays };
}
