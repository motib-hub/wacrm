import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/ai/admin-client';
import { isHubRequest } from '@/lib/marcas/funnel/key';
import { parseIngest, PayloadError, type IngestPayload } from '@/lib/marcas/funnel/payload';
import { planSync } from '@/lib/marcas/funnel/sync';

// Fork-only (Marcas · embudo): how the agency's own scripts feed the hub.
// POST /api/marcas/hub/ingest   Authorization: Bearer <hub key>
// Answers with counts, unknown signals and the items already closed here.

function check(result: { error: { message: string } | null }, step: string): void {
  if (result.error) throw new Error(`${step}: ${result.error.message}`);
}

export async function POST(request: Request) {
  if (!(await isHubRequest(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let payload: IngestPayload;
  try {
    payload = parseIngest(await request.json());
  } catch (err) {
    return NextResponse.json({ error: 'Invalid body', field: err instanceof PayloadError ? err.message : 'json' }, { status: 400 });
  }
  const { sync, items, ops, signals } = payload;
  const db = supabaseAdmin();
  const now = new Date().toISOString();
  const totals = { created: 0, updated: 0, closed: 0 };
  const closedInHub: { scope: string; title: string }[] = [];
  const unknownSignals: string[] = [];

  try {
    for (const list of sync) {
      const known = await db.from('marcas_items').select('id, ref, title, detail, status').eq('scope', list.scope).limit(1000);
      check(known, 'read');
      const plan = planSync(known.data ?? [], list.items);
      // Close before updating: a freed ref may be the one a reworded item takes.
      if (plan.close.length > 0) {
        check(await db.from('marcas_items').update({ status: 'hecho' }).in('id', plan.close), 'close');
      }
      for (const u of plan.update) {
        check(await db.from('marcas_items').update({ ref: u.ref, detail: u.detail }).eq('id', u.id), 'update');
      }
      if (plan.create.length > 0) {
        const rows = plan.create.map((i) => ({ ...i, scope: list.scope, brand_id: list.brand, source: 'historial' }));
        check(await db.from('marcas_items').insert(rows), 'create');
      }
      totals.created += plan.create.length;
      totals.updated += plan.update.length;
      totals.closed += plan.close.length;
      closedInHub.push(...plan.closedInHub.map((title) => ({ scope: list.scope, title })));
    }

    if (items.length > 0) {
      const rows = items.map(({ brand, due, ...i }) => ({ ...i, brand_id: brand, due_date: due }));
      check(await db.from('marcas_items').insert(rows), 'items');
      totals.created += items.length;
    }

    for (const { id, due, ...patch } of ops) {
      check(await db.from('marcas_items').update(due === undefined ? patch : { ...patch, due_date: due }).eq('id', id), 'ops');
      totals.updated++;
    }

    for (const s of signals) {
      const patch = {
        alert: s.alert,
        updated_at: now,
        ...(s.alive ? { last_at: now } : {}),
        ...(s.covers_until ? { covers_until: s.covers_until } : {}),
        ...(s.note !== undefined ? { note: s.note } : {}),
      };
      const result = await db.from('marcas_signals').update(patch).eq('id', s.id).select('id');
      check(result, 'signals');
      if (!result.data?.length) unknownSignals.push(s.id);
    }
  } catch (err) {
    console.error('[marcas/hub/ingest]', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Could not save', ...totals }, { status: 500 });
  }

  return NextResponse.json({ ...totals, closedInHub, unknownSignals });
}
