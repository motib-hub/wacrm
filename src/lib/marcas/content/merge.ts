import type { ContentPiece, PieceMedia, PlannedRow } from './types';

/**
 * Joins the planning sheet with what the dated Drive folders hold.
 * Pure: tested in merge.test.ts.
 *
 * Rules, in order:
 *  1. A row's own "Pieza" link always wins.
 *  2. A feed row with a date and no link takes that day's Drive feed
 *     folder (first unclaimed one, in name order) — so uploading to the
 *     right folder is enough, nobody has to paste the link.
 *  3. Feed folders no row claimed become "unplanned" pieces, so material
 *     that isn't in the plan is visible rather than silently ignored.
 *  4. Each day's Drive stories become one "Historias" piece, minus any
 *     file a sheet row already links (Maracaibo lists stories row by row).
 *  5. A row with no format ticked whose link is a file of the Stories
 *     folder is a story: the file says what it is even when the sheet's
 *     FEED / HISTORIA boxes were left blank.
 *  6. A month's loose numbered feed files ("01.mp4", "02.mp4") go, in
 *     order, to that month's feed rows in sheet order: "03" is the 3rd
 *     feed piece of the month. A row that already has material keeps it
 *     and its number's file shows up as unplanned instead.
 *  7. A story row with a date and no link takes that day's Drive
 *     stories, one file per row in name order (leftovers go to the
 *     day's last row), so the card shows the material instead of
 *     "falta pieza" next to a separate, unmatched "Historias" card.
 */

export interface DriveFeedFolder {
  id: string;
  date: string;
  title: string;
  /** Set when the piece is a loose dated file rather than a folder. */
  media?: PieceMedia;
}

/** A loose feed file named by its place in the month, not by date. */
export interface DriveFeedNumbered {
  month: string; // YYYY-MM
  n: number;
  media: PieceMedia;
}

export interface DriveStoryDay {
  date: string;
  media: PieceMedia[];
  /** The day's folder, or the month folder when stories are loose files. */
  folderUrl: string;
  /** The day's "QUE SUBIR.txt", cleaned (see manual.ts). */
  note?: string;
}

export interface MergeInput {
  rows: PlannedRow[];
  feedFolders: DriveFeedFolder[];
  feedNumbered?: DriveFeedNumbered[];
  storyDays: DriveStoryDay[];
}

export type Draft = Omit<ContentPiece, 'status' | 'media'> & { media?: PieceMedia[] };

const folderUrl = (id: string) => `https://drive.google.com/drive/folders/${id}`;
const isStory = (r: PlannedRow) => r.formats.includes('historia') && !r.formats.some((f) => f !== 'historia');

const feedLink = (f: { id: string; media?: PieceMedia }) =>
  f.media
    ? { link: { kind: 'drive-file' as const, id: f.id, url: f.media.viewUrl || `https://drive.google.com/file/d/${f.id}/view` }, media: [f.media] }
    : { link: { kind: 'drive-folder' as const, id: f.id, url: folderUrl(f.id) } };

const unplanned = (key: string, date: string | null, title: string, extra: Partial<Draft>): Draft => ({
  key,
  date,
  time: null,
  title,
  formats: [],
  copy: '',
  story: '',
  notes: '',
  scheduled: false,
  link: null,
  origin: 'drive',
  ...extra,
});

export function mergeSheetAndDrive({ rows, feedFolders, feedNumbered = [], storyDays }: MergeInput): Draft[] {
  const claimed = new Set<string>();
  for (const r of rows) if (r.link?.kind === 'drive-folder' || r.link?.kind === 'drive-file') claimed.add(r.link.id);

  const byDate = new Map<string, DriveFeedFolder[]>();
  for (const f of feedFolders) {
    if (claimed.has(f.id)) continue;
    byDate.set(f.date, [...(byDate.get(f.date) ?? []), f]);
  }

  const storyFiles = new Set(storyDays.flatMap((d) => d.media.map((m) => m.id)));
  const withFormat = (row: PlannedRow): PlannedRow =>
    row.formats.length === 0 && row.link?.kind === 'drive-file' && storyFiles.has(row.link.id)
      ? { ...row, formats: ['historia'] }
      : row;

  // Rules 1–2: own link, else the day's dated feed folder or file.
  const out: Draft[] = rows.map(withFormat).map((row) => {
    if (row.link || !row.date || isStory(row)) return { ...row, origin: 'sheet' as const };
    const folder = byDate.get(row.date)?.shift();
    if (!folder) return { ...row, origin: 'sheet' as const };
    claimed.add(folder.id);
    return { ...row, origin: 'sheet' as const, ...feedLink(folder) };
  });

  // Rule 6: numbered feed files, counted over the month's feed rows.
  const feedRowsByMonth = new Map<string, Draft[]>();
  for (const d of out) {
    if (!d.date || isStory(d)) continue;
    const month = d.date.slice(0, 7);
    feedRowsByMonth.set(month, [...(feedRowsByMonth.get(month) ?? []), d]);
  }
  for (const list of feedRowsByMonth.values()) list.sort((a, b) => a.date!.localeCompare(b.date!));
  const numberedLeft: DriveFeedNumbered[] = [];
  for (const f of feedNumbered) {
    if (claimed.has(f.media.id)) continue;
    const target = feedRowsByMonth.get(f.month)?.[f.n - 1];
    if (!target || target.link) {
      numberedLeft.push(f);
      continue;
    }
    claimed.add(f.media.id);
    Object.assign(target, feedLink({ id: f.media.id, media: f.media }));
  }

  // Rule 3: feed material no row claimed.
  for (const folders of byDate.values()) {
    for (const f of folders) out.push(unplanned(`drive:${f.id}`, f.date, f.title, feedLink(f)));
  }
  for (const f of numberedLeft) {
    out.push(unplanned(`drive:${f.media.id}`, null, `Feed ${String(f.n).padStart(2, '0')} · ${f.month.slice(5)}/${f.month.slice(0, 4)}`, feedLink({ id: f.media.id, media: f.media })));
  }

  // Rule 7: story rows take their day's stories.
  const storyRowsByDate = new Map<string, Draft[]>();
  for (const d of out) {
    if (d.origin !== 'sheet' || d.link || !d.date || !isStory(d)) continue;
    storyRowsByDate.set(d.date, [...(storyRowsByDate.get(d.date) ?? []), d]);
  }

  // Rule 4: what's left of each day's stories, as one card.
  for (const day of storyDays) {
    const media = day.media.filter((m) => !claimed.has(m.id));
    const dayRows = storyRowsByDate.get(day.date) ?? [];
    if (dayRows.length > 0 && media.length > 0) {
      dayRows.forEach((r, i) => {
        const mine = i < dayRows.length - 1 ? media.slice(i, i + 1) : media.slice(i);
        if (mine.length === 0) return;
        for (const m of mine) claimed.add(m.id);
        const single = mine.length === 1;
        r.link = single
          ? { kind: 'drive-file', id: mine[0].id, url: mine[0].viewUrl || `https://drive.google.com/file/d/${mine[0].id}/view` }
          : { kind: 'drive-folder', id: day.folderUrl.split('/').pop() ?? '', url: day.folderUrl };
        r.media = mine;
        if (day.note && mine.some((m) => m.manual)) r.manualNote = day.note;
      });
      continue;
    }
    if (media.length === 0) continue;
    out.push(
      unplanned(`stories:${day.date}`, day.date, '', {
        formats: ['historia'],
        link: { kind: 'drive-folder', id: day.folderUrl.split('/').pop() ?? '', url: day.folderUrl },
        media,
        ...(day.note && media.some((m) => m.manual) ? { manualNote: day.note } : {}),
      }),
    );
  }
  return out;
}
