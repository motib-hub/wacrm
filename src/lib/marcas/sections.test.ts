import { describe, expect, it } from 'vitest';
import { sectionsFor } from './sections';

describe('sectionsFor', () => {
  it('shows money and agenda to admins only', () => {
    const keys = (role: 'admin' | 'equipo' | null) => sectionsFor(role).map((s) => s.key);
    expect(keys('admin')).toEqual(['summary', 'funnel', 'clients', 'tasks', 'content', 'agenda', 'finance']);
    expect(keys('equipo')).toEqual(['summary', 'funnel', 'clients', 'tasks', 'content']);
    expect(keys(null)).toEqual(keys('equipo'));
  });
});
