"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ExternalLink } from "lucide-react";
import { accessesOf } from "@/lib/marcas/file/rules";
import type { AccessState, BrandAccess, BrandEntry } from "@/lib/marcas/file/types";
import { cn } from "@/lib/utils";
import { shortDate } from "./brand-grid";
import { Panel, ROW } from "./panel";

const STATE_CLASS: Record<AccessState, string> = {
  falta: "font-medium text-destructive",
  sin_verificar: "text-amber-500",
  listo: "text-primary",
};

export function DocumentList({ entries }: { entries: BrandEntry[] }) {
  const t = useTranslations("Marcas.file");
  const documents = entries.filter((e) => e.kind === "documento");
  return (
    <Panel title={t("documents")}>
      {documents.length === 0 ? <p className="text-sm text-muted-foreground">{t("noDocuments")}</p> : null}
      <ul className="divide-y divide-border">
        {documents.map((d) => (
          <li key={d.id} className={ROW}>
            <Text entry={d} />
            {d.url ? (
              <a
                href={d.url}
                target="_blank"
                rel="noreferrer noopener"
                aria-label={t("openNamed", { name: d.title })}
                className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-primary hover:bg-muted"
              >
                {t("open")}
                <ExternalLink className="size-3" aria-hidden />
              </a>
            ) : (
              <span className="shrink-0 py-1 text-xs text-muted-foreground">{t("onMac")}</span>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** What is missing in sight; what is ready, folded. */
export function AccessList({ entries }: { entries: BrandEntry[] }) {
  const t = useTranslations("Marcas.file");
  const [showReady, setShowReady] = useState(false);
  const accesses = accessesOf(entries);
  const ready = accesses.filter((a) => a.state === "listo");
  const open = accesses.filter((a) => a.state !== "listo");
  return (
    <Panel title={t("accesses")} hint={t("accessesHint")}>
      {accesses.length === 0 ? <p className="text-sm text-muted-foreground">{t("noAccesses")}</p> : null}
      <ul className="divide-y divide-border">
        {[...open, ...(showReady ? ready : [])].map((a) => (
          <AccessRow key={a.id} access={a} />
        ))}
      </ul>
      {ready.length > 0 ? (
        <button type="button" aria-expanded={showReady} onClick={() => setShowReady(!showReady)} className="w-fit rounded-md py-1 text-sm text-primary hover:underline">
          {t(showReady ? "hideReady" : "showReady", { count: ready.length })}
        </button>
      ) : null}
    </Panel>
  );
}

function AccessRow({ access }: { access: BrandAccess }) {
  const t = useTranslations("Marcas.file");
  return (
    <li className={ROW}>
      <Text entry={access} />
      <span className={cn("shrink-0", STATE_CLASS[access.state])}>{t(`state.${access.state}`)}</span>
    </li>
  );
}

function Text({ entry }: { entry: BrandEntry }) {
  const t = useTranslations("Marcas.file");
  const locale = useLocale();
  const seen = entry.checked_on ? t("seenOn", { date: shortDate(entry.checked_on, locale) }) : null;
  const detail = [entry.detail, seen].filter(Boolean).join(" · ");
  return (
    <span className="min-w-0">
      <span className="block text-foreground">{entry.title}</span>
      {detail ? <span className="block text-xs text-muted-foreground">{detail}</span> : null}
    </span>
  );
}
