import { describe, expect, it } from 'vitest';
import { monthsBetween, sameDayNextMonth, shiftMonth } from './months';

describe('months', () => {
  it('moves across years', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(monthsBetween('2026-11', '2027-01')).toEqual(['2026-11', '2026-12', '2027-01']);
    expect(monthsBetween('2027-01', '2026-11')).toEqual([]);
  });
  it('keeps the day, or the last one when the month is shorter', () => {
    expect(sameDayNextMonth('2026-12-20')).toBe('2027-01-20');
    expect(sameDayNextMonth('2027-01-31')).toBe('2027-02-28');
    expect(sameDayNextMonth('2027-07-18', 12)).toBe('2028-07-18');
  });
});
