import { describe, expect, it } from 'vitest';
import { mergeSheetAndDrive } from './merge';
import type { PieceMedia, PlannedRow } from './types';

const row = (o: Partial<PlannedRow>): PlannedRow => ({
  key: o.key ?? 'k', date: null, time: null, title: 't', formats: [], copy: '', story: '',
  notes: '', scheduled: false, link: null, ...o,
});
const media = (id: string): PieceMedia => ({ id, name: id, kind: 'image', thumbnail: null, viewUrl: '', manual: false });

describe('mergeSheetAndDrive', () => {
  it('gives a linkless feed row the Drive folder of its date', () => {
    const out = mergeSheetAndDrive({
      rows: [row({ key: 'a', date: '2026-11-18', formats: ['carrusel'] })],
      feedFolders: [{ id: 'F18', date: '2026-11-18', title: 'Paletas' }],
      storyDays: [],
    });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ key: 'a', origin: 'sheet', link: { kind: 'drive-folder', id: 'F18' } });
  });

  it('keeps the row link and does not reuse its folder', () => {
    const out = mergeSheetAndDrive({
      rows: [row({ key: 'a', date: '2026-11-04', link: { kind: 'drive-folder', id: 'F04', url: 'u' } })],
      feedFolders: [{ id: 'F04', date: '2026-11-04', title: '' }],
      storyDays: [],
    });
    expect(out).toHaveLength(1);
  });

  it('surfaces folders no row claims as unplanned pieces', () => {
    const out = mergeSheetAndDrive({
      rows: [],
      feedFolders: [{ id: 'F20', date: '2026-11-20', title: 'Reel Söft' }],
      storyDays: [],
    });
    expect(out[0]).toMatchObject({ origin: 'drive', date: '2026-11-20', title: 'Reel Söft' });
  });

  it('adds one stories piece per day, without files a row already links', () => {
    const out = mergeSheetAndDrive({
      rows: [row({ key: 's', date: '2026-11-02', formats: ['historia'], link: { kind: 'drive-file', id: 'S1', url: 'u' } })],
      feedFolders: [],
      storyDays: [
        { date: '2026-11-02', media: [media('S1'), media('S2')], folderUrl: 'https://drive.google.com/drive/folders/M' },
        { date: '2026-11-03', media: [media('S1')], folderUrl: 'https://drive.google.com/drive/folders/M' },
      ],
    });
    const stories = out.filter((p) => p.key.startsWith('stories:'));
    expect(stories).toHaveLength(1);
    expect(stories[0].media?.map((m) => m.id)).toEqual(['S2']);
  });

  it('never pairs a story row with a feed folder', () => {
    const out = mergeSheetAndDrive({
      rows: [row({ key: 'h', date: '2026-11-10', formats: ['historia'] })],
      feedFolders: [{ id: 'F10', date: '2026-11-10', title: '' }],
      storyDays: [],
    });
    expect(out.find((p) => p.key === 'h')?.link).toBeNull();
    expect(out.find((p) => p.key === 'drive:F10')).toBeTruthy();
  });

  it('carries the how-to only while the day still has a by-hand file', () => {
    const url = 'https://drive.google.com/drive/folders/D';
    const out = mergeSheetAndDrive({
      rows: [row({ key: 's', date: '2026-11-18', formats: ['historia'], link: { kind: 'drive-file', id: 'M1', url: 'u' } })],
      feedFolders: [],
      storyDays: [
        { date: '2026-11-17', media: [{ ...media('M2'), manual: true }], folderUrl: url, note: 'Subí desde las 12' },
        { date: '2026-11-18', media: [{ ...media('M1'), manual: true }, media('A1')], folderUrl: url, note: 'Subí desde las 12' },
      ],
    });
    expect(out.find((p) => p.key === 'stories:2026-11-17')?.manualNote).toBe('Subí desde las 12');
    expect(out.find((p) => p.key === 'stories:2026-11-18')?.manualNote).toBeUndefined();
  });

  it('reads a row with no format ticked as a story when it links a Stories file', () => {
    const out = mergeSheetAndDrive({
      rows: [
        row({ key: 'pulpa', date: '2026-11-17', link: { kind: 'drive-file', id: 'S2', url: 'u' } }),
        row({ key: 'otro', date: '2026-11-17', link: { kind: 'drive-file', id: 'X', url: 'u' } }),
      ],
      feedFolders: [],
      storyDays: [{ date: '2026-11-17', media: [media('S1'), media('S2')], folderUrl: 'https://drive.google.com/drive/folders/M' }],
    });
    expect(out.find((p) => p.key === 'pulpa')?.formats).toEqual(['historia']);
    expect(out.find((p) => p.key === 'otro')?.formats).toEqual([]);
  });

  it('gives each linkless story row its day\'s stories, leftovers to the last row', () => {
    const url = 'https://drive.google.com/drive/folders/D';
    const out = mergeSheetAndDrive({
      rows: [
        row({ key: 'h1', date: '2026-12-01', formats: ['historia'] }),
        row({ key: 'h2', date: '2026-12-01', formats: ['historia'] }),
        row({ key: 'h3', date: '2026-12-02', formats: ['historia'] }),
        row({ key: 'h4', date: '2026-12-02', formats: ['historia'] }),
      ],
      feedFolders: [],
      storyDays: [
        { date: '2026-12-01', media: [media('A'), media('B'), media('C')], folderUrl: url },
        { date: '2026-12-02', media: [media('D')], folderUrl: url },
      ],
    });
    expect(out.filter((p) => p.key.startsWith('stories:'))).toHaveLength(0);
    expect(out.find((p) => p.key === 'h1')?.media?.map((m) => m.id)).toEqual(['A']);
    expect(out.find((p) => p.key === 'h2')?.media?.map((m) => m.id)).toEqual(['B', 'C']);
    expect(out.find((p) => p.key === 'h3')?.link).toMatchObject({ kind: 'drive-file', id: 'D' });
    // One story planned on the 2nd is still missing: that row stays without material.
    expect(out.find((p) => p.key === 'h4')?.link).toBeNull();
  });

  it('matches numbered feed files to the month\'s feed rows in order', () => {
    const out = mergeSheetAndDrive({
      rows: [
        row({ key: 'r1', date: '2026-12-01', formats: ['reel'] }),
        row({ key: 's1', date: '2026-12-01', formats: ['historia'] }),
        row({ key: 'r2', date: '2026-12-03', formats: ['reel'], link: { kind: 'drive-folder', id: 'X', url: 'u' } }),
        row({ key: 'r3', date: '2026-12-05', formats: ['reel'] }),
      ],
      feedFolders: [],
      feedNumbered: [
        { month: '2026-12', n: 1, media: media('N1') },
        { month: '2026-12', n: 2, media: media('N2') },
        { month: '2026-12', n: 3, media: media('N3') },
        { month: '2026-12', n: 9, media: media('N9') },
      ],
      storyDays: [],
    });
    expect(out.find((p) => p.key === 'r1')?.link).toMatchObject({ kind: 'drive-file', id: 'N1' });
    expect(out.find((p) => p.key === 's1')?.link).toBeNull();
    expect(out.find((p) => p.key === 'r2')?.link).toMatchObject({ id: 'X' });
    expect(out.find((p) => p.key === 'r3')?.media?.map((m) => m.id)).toEqual(['N3']);
    expect(out.filter((p) => p.origin === 'drive').map((p) => p.key)).toEqual(['drive:N2', 'drive:N9']);
  });

  it('takes a loose dated feed file like a dated folder', () => {
    const out = mergeSheetAndDrive({
      rows: [row({ key: 'a', date: '2026-12-10', formats: ['carrusel'] })],
      feedFolders: [{ id: 'F', date: '2026-12-10', title: '', media: media('F') }],
      storyDays: [],
    });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ link: { kind: 'drive-file', id: 'F' } });
  });
});
