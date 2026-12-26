"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { DATE_KINDS, DATE_REPEATS, type AgendaDate, type DateKind, type DateRepeats } from "@/lib/marcas/agenda/types";
import type { MarcasBrand } from "@/lib/marcas/types";
import { AreaField, NumberField, SelectField, TextField, parseAmount } from "../fields";
import { FormDialog } from "../form-dialog";
import type { AgendaActions } from "./use-agenda";

const NOTICE_MAX = 365;

export function DateDialog({
  date,
  brands,
  today,
  actions,
  onClose,
}: {
  date: AgendaDate | null;
  brands: MarcasBrand[];
  today: string;
  actions: AgendaActions;
  onClose: () => void;
}) {
  const t = useTranslations("Marcas.agenda");
  const tFunnel = useTranslations("Marcas.funnel");
  const [title, setTitle] = useState(date?.title ?? "");
  const [detail, setDetail] = useState(date?.detail ?? "");
  const [dueOn, setDueOn] = useState(date?.due_on ?? today);
  const [notice, setNotice] = useState(String(date?.notice_days ?? 15));
  const [kind, setKind] = useState<DateKind>(date?.kind ?? "cliente");
  const [repeats, setRepeats] = useState<DateRepeats>(date?.repeats ?? "no");
  const [brandId, setBrandId] = useState(date?.brand_id ?? "");
  const days = parseAmount(notice);

  return (
    <FormDialog
      title={date ? t("editTitle") : t("add")}
      canSave={title.trim() !== "" && Boolean(dueOn) && days !== null && Number.isInteger(days) && days <= NOTICE_MAX}
      onClose={onClose}
      onDelete={date ? () => actions.remove(date.id) : undefined}
      onSave={() =>
        actions.save(date?.id ?? null, {
          title: title.trim(), detail: detail.trim() || null, due_on: dueOn, notice_days: days!, kind, repeats, brand_id: brandId || null,
        })
      }
    >
      <TextField label={t("what")} value={title} onChange={setTitle} maxLength={200} />
      <div className="grid grid-cols-2 gap-3">
        <TextField type="date" label={t("when")} value={dueOn} onChange={setDueOn} />
        <NumberField label={t("notice")} value={notice} onChange={setNotice} />
        <SelectField label={t("kindLabel")} value={kind} onChange={setKind} options={DATE_KINDS.map((k) => ({ value: k, label: t(`kind.${k}`) }))} />
        <SelectField label={t("repeatsLabel")} value={repeats} onChange={setRepeats} options={DATE_REPEATS.map((r) => ({ value: r, label: t(`repeats.${r}`) }))} />
      </div>
      <SelectField
        label={tFunnel("brand")}
        value={brandId}
        onChange={setBrandId}
        options={[{ value: "", label: tFunnel("noBrand") }, ...brands.map((b) => ({ value: b.id, label: b.name }))]}
      />
      <AreaField label={t("detail")} value={detail} onChange={setDetail} maxLength={1000} />
    </FormDialog>
  );
}
