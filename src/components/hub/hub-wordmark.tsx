"use client";

import { BRAND } from "@/lib/branding";
import { HAS_HUB_LOGO, HubLogo } from "@/components/hub/hub-logo";
import { useMarcasMember } from "@/hooks/use-marcas-member";

/**
 * The sidebar's product name (fork-only). The agency team (Marcas
 * members) sees the "MotibHub." logo next to the mark; client accounts
 * keep seeing BRAND.name ("MOTIB CRM"). A deployment that renames the hub
 * has no drawn logo, so it gets its name as text. Until membership
 * resolves it holds the space without flashing either name.
 */
export function HubWordmark() {
  const { member, loading } = useMarcasMember();

  if (loading) return <span className="invisible">{BRAND.name}</span>;
  if (!member) return <>{BRAND.name}</>;

  if (HAS_HUB_LOGO) return <HubLogo label="Motib Hub" className="h-[22px] w-auto" />;

  return (
    <>
      {BRAND.hub.lead}{" "}
      <span style={{ color: BRAND.hub.accentColor }}>{BRAND.hub.accent}</span>
    </>
  );
}
