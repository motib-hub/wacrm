"use client";

import { useState, type ComponentProps } from "react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";

/** Password field with a show/hide toggle (fork-only). */
export function PasswordInput(props: Omit<ComponentProps<typeof Input>, "type">) {
  const t = useTranslations("Hub.auth");
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <Input {...props} type={visible ? "text" : "password"} style={{ paddingRight: 92 }} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-controls={props.id}
        className="absolute inset-y-1.5 right-1.5 rounded-lg px-3 text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        {visible ? t("hide") : t("show")}
      </button>
    </div>
  );
}
