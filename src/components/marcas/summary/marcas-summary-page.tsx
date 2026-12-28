"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { brokenSignals, dueEntries, focusItems } from "@/lib/marcas/funnel/rules";
import type { MarcasBrand, MarcasMember } from "@/lib/marcas/types";
import { MarcasSectionHeader } from "../section-header";
import { useMarcasWorkspace } from "../use-marcas-workspace";
import { AgendaNotices } from "../agenda/agenda-notices";
import { dayLabel } from "../content/content-style";
import { CaptureBox } from "../funnel/capture-box";
import { FunnelRow } from "../funnel/funnel-row";
import { useFunnel, useOwnerLabels } from "../funnel/use-funnel";
import { QuestionsPanel } from "../questions/questions-panel";
import { InstagramGrid } from "./instagram-grid";
import { useMarcasSummary } from "./use-marcas-summary";

/**
 * /marcas/resumen — the morning screen: what to do today, what stopped
 * working, what is due, and whether the plan went out on Instagram. The
 * rules live in src/lib/marcas/funnel/rules.ts (shared with the morning
 * mail) and src/lib/marcas/instagram/tally.ts; this file lays them out.
 */
export function MarcasSummaryPage({ member }: { member: MarcasMember }) {
  const t = useTranslations("Marcas");
  const { brands, members, error } = useMarcasWorkspace(true);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      <MarcasSectionHeader />
      {error ? (
        <p className="text-sm text-destructive">{t("loadError", { message: error })}</p>
      ) : !brands ? (
        <div className="flex justify-center py-16">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <SummaryBody brands={brands} members={members} isAdmin={member.role === "admin"} />
      )}
    </div>
  );
}

const DUE_DAYS = 7;

function SummaryBody({ brands, members, isAdmin }: { brands: MarcasBrand[]; members: MarcasMember[]; isAdmin: boolean }) {
  const t = useTranslations("Marcas.summary");
  const tFunnel = useTranslations("Marcas.funnel");
  const tContent = useTranslations("Marcas.content");
  const locale = useLocale();
  const s = useMarcasSummary(brands);
  const funnel = useFunnel({ withSignals: isAdmin });
  const ownerLabels = useOwnerLabels(members);

  const brandsById = useMemo(() => new Map(brands.map((b) => [b.id, b])), [brands]);
  const brandName = (id: string) => brandsById.get(id)?.name ?? id;
  const pieces = s.content.pieces;
  const ig = s.instagram.data;
  const failedBrands = Object.keys(s.content.errors);

  const focus = focusItems(funnel.items ?? [], s.today, isAdmin ? "admin" : "equipo");
  const due = dueEntries(funnel.items ?? [], s.tasks ?? [], s.today, DUE_DAYS);
  // eslint-disable-next-line react-hooks/purity -- "late" is relative to now by design
  const broken = brokenSignals(funnel.signals ?? [], new Date());

  return (
    <div className="flex flex-col gap-5">
      <CaptureBox brands={brands} ownerLabels={ownerLabels} onAdd={funnel.add} />
      {funnel.error ? <p className="text-sm text-destructive">{funnel.error}</p> : null}

      <Panel
        title={tFunnel("focusTitle")}
        action={<PanelLink href="/marcas/pendientes" label={tFunnel("seeAll", { count: funnel.items?.length ?? 0 })} />}
        loading={!funnel.items && !funnel.error}
        empty={focus.length === 0 ? tFunnel("focusEmpty") : null}
      >
        {focus.map((item) => (
          <FunnelRow
            key={item.id}
            item={item}
            brand={item.brand_id ? brandsById.get(item.brand_id) : undefined}
            today={s.today}
            ownerLabels={ownerLabels}
            canReassign={isAdmin}
            onUpdate={funnel.update}
          />
        ))}
      </Panel>

      {isAdmin ? <QuestionsPanel items={funnel.items} brandsById={brandsById} today={s.today} reloadItems={funnel.reload} /> : null}

      {isAdmin ? <AgendaNotices brandsById={brandsById} today={s.today} /> : null}

      <div className={cn("grid grid-cols-1 gap-5", isAdmin && "lg:grid-cols-2")}>
        {isAdmin ? (
          <Panel title={tFunnel("brokenTitle")} loading={!funnel.signals && !funnel.error} empty={broken.length === 0 ? tFunnel("brokenEmpty") : null}>
            {broken.map((signal) => (
              <li key={signal.id} className="flex items-center gap-2 py-2 text-sm">
                <span className={cn("size-2 shrink-0 rounded-full", signal.alert || signal.kind === "robot" ? "bg-destructive" : "bg-amber-500")} />
                <span className="min-w-0 flex-1">
                  <span className="block text-foreground">{signal.label}</span>
                  <span className="block text-xs text-muted-foreground">
                    {signal.alert ??
                      (signal.kind === "cola"
                        ? signal.days === null || signal.days < 0
                          ? tFunnel("queueEmpty")
                          : tFunnel("queueUntil", { date: dayLabel(signal.covers_until!, locale) })
                        : signal.days === null
                          ? tFunnel("never")
                          : tFunnel("ago", { days: signal.days }))}
                  </span>
                </span>
                {signal.kind === "ritmo" && !signal.auto ? (
                  <Button variant="outline" size="sm" onClick={() => funnel.mark(signal.id)}>
                    {tFunnel("didIt")}
                  </Button>
                ) : null}
              </li>
            ))}
          </Panel>
        ) : null}

        <Panel
          title={tFunnel("dueTitle")}
          action={<PanelLink href="/marcas/tareas" label={t("tasksOpen")} />}
          loading={(!s.tasks || !funnel.items) && !funnel.error}
          empty={due.length === 0 ? tFunnel("dueEmpty") : null}
        >
          {due.map((entry) => (
            <li key={entry.key} className="flex items-center gap-2 py-2 text-sm">
              <span className="size-2 shrink-0 rounded-full bg-muted-foreground" style={{ backgroundColor: entry.brandId ? brandsById.get(entry.brandId)?.color : undefined }} />
              <span className="min-w-0 flex-1 truncate text-foreground">{entry.title}</span>
              <span className={cn("shrink-0 text-xs", entry.late ? "font-medium text-destructive" : "text-muted-foreground")}>
                {dayLabel(entry.date, locale)}
              </span>
            </li>
          ))}
        </Panel>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>
          {pieces && ig && s.yesterday.total > 0 ? `${t("yesterday", { met: s.yesterday.met, total: s.yesterday.total })} · ` : ""}
          {t("timezone")}
        </span>
        <Button
          variant="outline"
          size="sm"
          className="ml-auto"
          onClick={() => {
            s.reload();
            void funnel.reload();
          }}
          disabled={s.content.loading}
        >
          <RefreshCw className={cn("size-3.5", s.content.loading && "animate-spin")} />
          {tContent("refresh")}
        </Button>
      </div>

      <InstagramGrid
        rows={s.igRows}
        days={s.days}
        today={s.today}
        loading={!pieces || !ig}
        failed={s.instagram.failed && !ig}
        configured={ig?.configured}
        truncated={ig?.truncated ?? false}
        footer={failedBrands.length > 0 ? t("someFailed", { brands: failedBrands.map(brandName).join(", ") }) : null}
      />
    </div>
  );
}

function PanelLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
      {label}
      <ArrowRight className="size-3" />
    </Link>
  );
}

/** A titled card with a list; shows a spinner while loading and a line when empty. */
function Panel({
  title,
  action,
  loading,
  empty,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  loading: boolean;
  empty: string | null;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-2">
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        {action ? <div className="ml-auto">{action}</div> : null}
      </div>
      {loading ? (
        <Loader2 className="mx-auto size-4 animate-spin text-muted-foreground" />
      ) : empty ? (
        <p className="text-xs text-muted-foreground">{empty}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">{children}</ul>
      )}
    </section>
  );
}
