"use client";

import { useParams } from "next/navigation";
import { MarcasGate } from "@/components/marcas/marcas-gate";
import { BrandWorkspace } from "@/components/marcas/brand-workspace";

export default function MarcasBrandPage() {
  const { id } = useParams<{ id: string }>();
  return <MarcasGate>{(member) => <BrandWorkspace key={id} brandId={id} isAdmin={member.role === "admin"} />}</MarcasGate>;
}
