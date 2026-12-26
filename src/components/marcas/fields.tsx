"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Labelled native fields for the hub's own dialogs (money, agenda). Native
 * on purpose: a phone's own date and number keyboards beat any widget.
 */

// 16px on phones keeps iOS from zooming in on focus.
const FIELD = "w-full min-w-0 rounded-md border border-border bg-muted px-2.5 py-2 text-base text-foreground sm:text-sm";

interface Shared {
  label: string;
  hint?: string;
  className?: string;
}

function Wrap({ id, label, hint, className, children }: Shared & { id: string; children: React.ReactNode }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
      </label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function TextField({
  value,
  onChange,
  type = "text",
  maxLength,
  ...shared
}: Shared & { value: string; onChange: (value: string) => void; type?: "text" | "date" | "month"; maxLength?: number }) {
  const id = useId();
  return (
    <Wrap id={id} {...shared}>
      <input id={id} type={type} value={value} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} className={FIELD} />
    </Wrap>
  );
}

export function NumberField({ value, onChange, ...shared }: Shared & { value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <Wrap id={id} {...shared}>
      <input id={id} type="number" inputMode="decimal" min={0} step="any" value={value} onChange={(e) => onChange(e.target.value)} className={FIELD} />
    </Wrap>
  );
}

export function AreaField({ value, onChange, maxLength, ...shared }: Shared & { value: string; onChange: (value: string) => void; maxLength?: number }) {
  const id = useId();
  return (
    <Wrap id={id} {...shared}>
      <textarea id={id} rows={3} value={value} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} className={cn(FIELD, "resize-y")} />
    </Wrap>
  );
}

export function SelectField<T extends string>({
  value,
  onChange,
  options,
  ...shared
}: Shared & { value: T; onChange: (value: T) => void; options: readonly { value: T; label: string }[] }) {
  const id = useId();
  return (
    <Wrap id={id} {...shared}>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as T)} className={FIELD}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Wrap>
  );
}

/** "" → null; anything that isn't a number ≥ 0 → null as well. */
export function parseAmount(value: string): number | null {
  const n = Number(value);
  return value.trim() !== "" && Number.isFinite(n) && n >= 0 ? n : null;
}
