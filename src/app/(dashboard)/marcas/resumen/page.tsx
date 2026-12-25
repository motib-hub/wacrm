"use client";

import { MarcasGate } from "@/components/marcas/marcas-gate";
import { MarcasSummaryPage } from "@/components/marcas/summary/marcas-summary-page";

// Motib HUB → Marcas → Resumen: what to do today, what stopped working,
// what is due, and Instagram planned vs published.
export default function MarcasSummaryRoute() {
  return <MarcasGate>{(member) => <MarcasSummaryPage member={member} />}</MarcasGate>;
}
