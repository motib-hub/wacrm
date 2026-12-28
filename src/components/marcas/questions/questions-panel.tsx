"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { FunnelItem } from "@/lib/marcas/funnel/types";
import type { MarcasBrand } from "@/lib/marcas/types";
import { QuestionRow } from "./question-row";
import { useQuestions } from "./use-questions";

/** The rest wait behind a button: three get answered, ten get skipped. */
const SHOWN = 3;

/**
 * "The app asks you" on the summary (admins). Renders nothing when there
 * is nothing to ask.
 */
export function QuestionsPanel({
  items,
  brandsById,
  today,
  reloadItems,
}: {
  items: FunnelItem[] | null;
  brandsById: Map<string, MarcasBrand>;
  today: string;
  reloadItems: () => Promise<void>;
}) {
  const t = useTranslations("Marcas.questions");
  const { questions, error, actions } = useQuestions(items, today, reloadItems);
  const [all, setAll] = useState(false);
  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (!questions || questions.length === 0) return null;
  const rest = questions.length - SHOWN;

  return (
    <section className="flex flex-col gap-1 rounded-xl border border-primary/40 bg-card p-4">
      <h2 className="text-sm font-semibold text-foreground">{t("title")}</h2>
      <p className="text-xs text-muted-foreground">{t("hint")}</p>
      <ul className="flex flex-col divide-y divide-border">
        {(all ? questions : questions.slice(0, SHOWN)).map((q) => (
          <QuestionRow key={q.id} question={q} brand={q.brandId ? brandsById.get(q.brandId) : undefined} today={today} actions={actions} />
        ))}
      </ul>
      {rest > 0 ? (
        <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="self-start text-xs text-primary hover:underline">
          {all ? t("less") : t("more", { count: rest })}
        </button>
      ) : null}
    </section>
  );
}
