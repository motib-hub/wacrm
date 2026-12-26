"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/**
 * The frame of the hub's edit dialogs: title, fields, and a footer that
 * deletes in two taps. Closes only when the save went through, so a
 * failed one never loses what was typed.
 */
export function FormDialog({
  title,
  canSave,
  onSave,
  onDelete,
  onClose,
  children,
}: {
  title: string;
  canSave: boolean;
  onSave: () => Promise<boolean>;
  onDelete?: () => Promise<boolean>;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const t = useTranslations("Marcas.edit");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const run = async (action: () => Promise<boolean>) => {
    setBusy(true);
    const ok = await action();
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto border-border bg-popover sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSave && !busy) void run(onSave);
          }}
        >
          {children}
          <DialogFooter className="flex-row items-center justify-between gap-2 sm:justify-between">
            {onDelete ? (
              <Button
                type="button"
                variant={confirming ? "destructive" : "ghost"}
                disabled={busy}
                onClick={() => (confirming ? void run(onDelete) : setConfirming(true))}
              >
                <Trash2 className="size-4" />
                {confirming ? t("confirm") : t("delete")}
              </Button>
            ) : (
              <span />
            )}
            <span className="flex gap-2">
              <Button type="button" variant="outline" onClick={onClose}>
                {t("cancel")}
              </Button>
              <Button type="submit" disabled={!canSave || busy}>
                {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                {t("save")}
              </Button>
            </span>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
