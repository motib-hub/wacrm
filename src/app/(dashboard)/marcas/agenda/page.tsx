"use client";

import { AgendaPage } from "@/components/marcas/agenda/agenda-page";
import { MarcasAdminGate } from "@/components/marcas/marcas-gate";

// Motib HUB → Marcas → Agenda (admins): every date, whatever its origin.
export default function MarcasAgendaPage() {
  return <MarcasAdminGate>{() => <AgendaPage />}</MarcasAdminGate>;
}
