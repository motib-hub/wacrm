import { describe, expect, it } from 'vitest';
import es from '../../../messages/es.json';
import { applyAuthCopy } from './auth-copy';

const flat = (o: Record<string, unknown>) => Object.keys(o).sort();

describe('applyAuthCopy', () => {
  it('only rewords keys upstream still has', () => {
    const out = applyAuthCopy(es, 'es');
    for (const ns of ['LoginPage', 'SignupPage', 'ForgotPasswordPage', 'ResetPasswordPage'] as const) {
      expect(flat(out[ns])).toEqual(flat(es[ns]));
      expect(out[ns]).not.toEqual(es[ns]);
    }
    expect(out.Sidebar).toBe(es.Sidebar);
  });

  it('leaves other locales alone', () => {
    expect(applyAuthCopy(es, 'pt')).toBe(es);
  });
});
