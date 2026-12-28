import type { ReactNode } from "react";
import { Red_Hat_Display } from "next/font/google";
import { BRAND } from "@/lib/branding";
import { BrandMark } from "@/components/brand/brand-mark";
import { HAS_HUB_LOGO, HubLogo } from "@/components/hub/hub-logo";
import "./auth-shell.css";

const redHat = Red_Hat_Display({ variable: "--font-auth", subsets: ["latin"] });

/**
 * The hub's look for every signed-out screen (fork-only): the agency's
 * website, so light whatever the app's mode. Upstream's pages render
 * inside unchanged; auth-shell.css restyles their cards by `data-slot`.
 * A deployment with another brand gets its own mark and name.
 */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className={`auth-shell ${redHat.variable}`}>
      <div className="auth-frame" aria-hidden="true" />
      <div className="auth-logo">
        {HAS_HUB_LOGO ? (
          <HubLogo label="Motib Hub" />
        ) : (
          <>
            <BrandMark className="h-7 w-7" />
            <span>{BRAND.name}</span>
          </>
        )}
      </div>
      <main className="auth-main">{children}</main>
      {HAS_HUB_LOGO ? (
        <div className="auth-watermark" aria-hidden="true">
          <HubLogo label="" />
        </div>
      ) : null}
    </div>
  );
}
