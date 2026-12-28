"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, ExternalLink, FolderOpen, Loader2, Sheet } from "lucide-react";
import { cn } from "@/lib/utils";
import { ContentBoard } from "./content/content-board";
import { BrandCover, useCovers } from "./file/brand-cover";
import { BrandFile } from "./file/brand-file";
import { TaskBoard } from "./task-board";
import { useMarcasTasks } from "./use-marcas-tasks";
import { useMarcasWorkspace } from "./use-marcas-workspace";

const TABS = ["file", "tasks", "content"] as const;

/** /marcas/[id] — one brand: its file, its board, its content. */
export function BrandWorkspace({ brandId, isAdmin }: { brandId: string; isAdmin: boolean }) {
  const t = useTranslations("Marcas");
  const { brands, members, error } = useMarcasWorkspace(true);
  const board = useMarcasTasks(brandId);
  const [tab, setTab] = useState<(typeof TABS)[number]>("file");
  const cover = useCovers(brandId).get(brandId);

  const loadError = error ?? board.error;
  if (loadError) return <p className="text-sm text-destructive">{t("loadError", { message: loadError })}</p>;
  if (!brands || !board.tasks) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const brand = brands.find((b) => b.id === brandId);
  if (!brand) {
    return (
      <div className="flex flex-col items-start gap-3 py-10">
        <p className="text-sm text-muted-foreground">{t("brandNotFound")}</p>
        <BackLink label={t("back")} />
      </div>
    );
  }

  const hasContent = Boolean(brand.sheet_url || brand.drive_url);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      <BackLink label={t("back")} />
      <header className="flex flex-col overflow-hidden rounded-xl border border-border bg-card sm:flex-row">
        <BrandCover brand={brand} image={cover} className="aspect-[16/7] shrink-0 sm:aspect-video sm:w-64 sm:self-start" />
        <div className="flex min-w-0 flex-1 flex-col gap-3 p-4 lg:flex-row lg:items-start">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h1 className="text-xl font-semibold text-foreground">{brand.name}</h1>
            {brand.tagline ? <p className="text-sm text-muted-foreground">{brand.tagline}</p> : null}
            {brand.contact_name && !brand.own ? (
              <p className="text-xs text-muted-foreground">{t("contact", { name: brand.contact_name })}</p>
            ) : null}
            {brand.notes ? <p className="mt-1 whitespace-pre-line text-sm text-foreground">{brand.notes}</p> : null}
          </div>
          {hasContent ? (
            <nav className="flex flex-wrap gap-2">
              {brand.sheet_url ? <ExternalButton href={brand.sheet_url} icon={Sheet} label={t("sheet")} /> : null}
              {brand.drive_url ? <ExternalButton href={brand.drive_url} icon={FolderOpen} label={t("drive")} /> : null}
            </nav>
          ) : null}
        </div>
      </header>

      <div role="tablist" className="inline-flex w-fit rounded-lg border border-border bg-muted/40 p-0.5">
        {(hasContent ? TABS : TABS.filter((key) => key !== "content")).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              tab === key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {key === "file" ? t("file.tab") : t(key === "tasks" ? "content.tabTasks" : "content.tabContent")}
          </button>
        ))}
      </div>

      {tab === "file" ? (
        <BrandFile brand={brand} isAdmin={isAdmin} />
      ) : tab === "content" && hasContent ? (
        <ContentBoard brandId={brand.id} />
      ) : (
        <TaskBoard
          tasks={board.tasks}
          brands={brands}
          members={members}
          brandId={brand.id}
          onAdd={board.add}
          onUpdate={board.update}
          onRemove={board.remove}
        />
      )}
    </div>
  );
}

function BackLink({ label }: { label: string }) {
  return (
    <Link
      href="/marcas"
      className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="size-4" />
      {label}
    </Link>
  );
}

function ExternalButton({ href, icon: Icon, label }: { href: string; icon: typeof Sheet; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-sm text-foreground transition-colors hover:bg-muted"
    >
      <Icon className="size-4 text-muted-foreground" />
      {label}
      <ExternalLink className="size-3 text-muted-foreground" />
    </a>
  );
}
