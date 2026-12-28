/** A titled block of the file. */
export function Panel({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card p-4">
      <header>
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </header>
      {children}
    </section>
  );
}

export const ROW = "flex items-start justify-between gap-3 py-2.5 text-sm";
