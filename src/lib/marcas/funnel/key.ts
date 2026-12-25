import { createHash, timingSafeEqual } from 'node:crypto';
import { supabaseAdmin } from '@/lib/ai/admin-client';

/**
 * The key the agency's own scripts present (notes sync, robots' signs of
 * life, morning mail). Only its SHA-256 is stored, as `sha256:<hex>` in
 * marcas_integrations 'hub': there is nothing to decrypt or leak.
 */
export async function isHubRequest(request: Request): Promise<boolean> {
  const auth = request.headers.get('authorization') ?? '';
  const given = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (given.length < 32) return false;
  const { data, error } = await supabaseAdmin()
    .from('marcas_integrations')
    .select('credentials')
    .eq('id', 'hub')
    .limit(1);
  const stored: unknown = data?.[0]?.credentials;
  if (error || typeof stored !== 'string' || !stored.startsWith('sha256:')) return false;
  const expected = Buffer.from(stored.slice(7), 'hex');
  const actual = createHash('sha256').update(given).digest();
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
