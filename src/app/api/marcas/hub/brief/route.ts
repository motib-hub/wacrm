import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/ai/admin-client';
import { fetchDates } from '@/lib/marcas/agenda/api';
import { agendaEntries, agendaNotices } from '@/lib/marcas/agenda/rules';
import type { AgendaEntry } from '@/lib/marcas/agenda/types';
import { fetchFinance } from '@/lib/marcas/finance/api';
import { fetchOpenItems } from '@/lib/marcas/funnel/api';
import { buildBrief } from '@/lib/marcas/funnel/brief';
import { isHubRequest } from '@/lib/marcas/funnel/key';
import { ITEM_COLUMNS, type FunnelItem, type SignalStatus } from '@/lib/marcas/funnel/types';
import { argentinaDate } from '@/lib/marcas/instagram/tally';
import { fetchAnswers } from '@/lib/marcas/questions/api';
import { openQuestions } from '@/lib/marcas/questions/rules';
import type { MarcasTask } from '@/lib/marcas/types';

// Fork-only (Marcas · embudo): the morning mail's content. The mail
// itself is sent by a private repo that already holds the mail account.
// POST /api/marcas/hub/brief            preview, sends nothing, no claim
// POST /api/marcas/hub/brief?claim=1    today's mail: once per day, from 7:00
//   200 {subject,text,html} · 204 out of hours or already sent
// POST /api/marcas/hub/brief?release=1  the mail failed: let the next try send it
//
// Scheduled runs start hours late and out of order, so the schedule tries
// several times and this decides which one counts.

const FROM_HOUR = 7;
const UNTIL_HOUR = 20;
const TASK_COLUMNS = 'id, brand_id, title, status, assignee_id, due_date, created_at, updated_at, done_at';

/** Dates to warn about and how much there is to answer. The mail still goes out if they can't be read. */
async function readMoney(db: ReturnType<typeof supabaseAdmin>, today: string, now: Date): Promise<{ agenda: AgendaEntry[]; questions: number }> {
  try {
    const [dates, finance, answers, items] = await Promise.all([fetchDates(db), fetchFinance(db), fetchAnswers(db), fetchOpenItems(db)]);
    return {
      agenda: agendaNotices(agendaEntries({ dates, finance, items: [], signals: [] }, today)),
      questions: openQuestions({ finance, answers, items }, today, now).length,
    };
  } catch (err) {
    console.error('[marcas/hub/brief] money:', err instanceof Error ? err.message : err);
    return { agenda: [], questions: 0 };
  }
}

export async function POST(request: Request) {
  if (!(await isHubRequest(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = supabaseAdmin();
  const now = new Date();
  const params = new URL(request.url).searchParams;
  if (params.get('release') === '1') {
    const { error } = await db.from('marcas_briefs').delete().eq('day', argentinaDate(now));
    return new NextResponse(null, { status: error ? 500 : 204 });
  }
  const claim = params.get('claim') === '1';
  // Argentina is UTC−3 all year.
  const hour = (now.getUTCHours() + 21) % 24;
  if (claim && (hour < FROM_HOUR || hour > UNTIL_HOUR)) return new NextResponse(null, { status: 204 });

  const [items, tasks, signals, brands, money] = await Promise.all([
    db.from('marcas_items').select(ITEM_COLUMNS).in('status', ['abierto', 'agendado']).limit(1000),
    db.from('marcas_tasks').select(TASK_COLUMNS).neq('status', 'hecho').limit(1000),
    db.rpc('marcas_signal_status'),
    db.from('marcas_brands').select('id, name'),
    readMoney(db, argentinaDate(now), now),
  ]);
  const failed = [items, tasks, signals, brands].find((r) => r.error);
  if (failed) {
    console.error('[marcas/hub/brief]', failed.error!.message);
    return NextResponse.json({ error: 'Could not read' }, { status: 500 });
  }

  const brief = buildBrief({
    items: items.data as FunnelItem[],
    tasks: tasks.data as MarcasTask[],
    signals: signals.data as SignalStatus[],
    ...money,
    brandNames: new Map((brands.data as { id: string; name: string }[]).map((b) => [b.id, b.name])),
    hubUrl: `${new URL(request.url).origin}/marcas/resumen`,
    now,
  });

  if (claim) {
    const { error } = await db.from('marcas_briefs').insert({ day: argentinaDate(now) });
    if (error?.code === '23505') return new NextResponse(null, { status: 204 });
    if (error) {
      console.error('[marcas/hub/brief] claim:', error.message);
      return NextResponse.json({ error: 'Could not claim' }, { status: 500 });
    }
  }
  return NextResponse.json(brief);
}
