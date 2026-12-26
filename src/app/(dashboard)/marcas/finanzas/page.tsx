"use client";

import { FinancePage } from "@/components/marcas/finance/finance-page";
import { MarcasAdminGate } from "@/components/marcas/marcas-gate";

// Motib HUB → Marcas → Finanzas (admins): what comes in and what goes out.
export default function MarcasFinancePage() {
  return <MarcasAdminGate>{() => <FinancePage />}</MarcasAdminGate>;
}
