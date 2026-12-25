"use client";

import { FunnelPage } from "@/components/marcas/funnel/funnel-page";
import { MarcasGate } from "@/components/marcas/marcas-gate";

// Motib HUB → Marcas → Pendientes: the funnel's full list.
export default function MarcasFunnelPage() {
  return <MarcasGate>{(member) => <FunnelPage member={member} />}</MarcasGate>;
}
