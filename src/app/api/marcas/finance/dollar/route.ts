import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// Fork-only (Marcas · Finanzas): today's informal dollar, selling price.
// GET /api/marcas/finance/dollar → {"rate": 1500} · 502 when unavailable
//
// Asked from the server because the CSP keeps the browser from calling
// anyone else. Nothing about the user or the clients is sent.

const SOURCE = 'https://dolarapi.com/v1/dolares/blue';

export async function GET() {
  const supabase = await createClient();
  const { data: role } = await supabase.rpc('marcas_role');
  if (role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  try {
    const res = await fetch(SOURCE, { signal: AbortSignal.timeout(8000), next: { revalidate: 600 } });
    const body: unknown = res.ok ? await res.json() : null;
    const rate = Number((body as { venta?: unknown } | null)?.venta);
    if (Number.isFinite(rate) && rate > 0) return NextResponse.json({ rate });
  } catch (err) {
    console.error('[marcas/finance/dollar]', err instanceof Error ? err.message : err);
  }
  return NextResponse.json({ error: 'unavailable' }, { status: 502 });
}
