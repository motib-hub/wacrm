import type { Currency } from "@/lib/marcas/finance/types";

/** "$1.200.000" or "USD 350". Whole pesos: cents are noise at this scale. */
export function money(amount: number, currency: Currency = "ARS"): string {
  const digits = currency === "ARS" || Number.isInteger(amount) ? 0 : 2;
  // Argentine format for everyone: these are pesos, whatever the UI language.
  const text = Math.abs(amount).toLocaleString("es-AR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${amount < 0 ? "−" : ""}${currency === "USD" ? "USD " : "$"}${text}`;
}

/** For table cells: "1,2 M", "320 mil". */
export function compactMoney(amount: number): string {
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toLocaleString("es-AR", { maximumFractionDigits: 2 })} M`;
  return `${Math.round(amount / 1000).toLocaleString("es-AR")} mil`;
}
