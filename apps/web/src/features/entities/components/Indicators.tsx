import type { CaseStatus, SourceTier } from "@aco/schema";
import type { ReactNode } from "react";
import { Badge } from "../../../components/ui/Badge";
import { StatusPill } from "../../../components/ui/StatusPill";
import { cn } from "../../../lib/cn";
import { CASE_STATUS_LABELS, SOURCE_TIER_SHORT_LABELS } from "../../../lib/labels";
import { entitiesCopy } from "../copy";
import { formatIsoDate } from "../formatters";
import { caseStatusTone, sourceTierBadgeTone } from "../sources";

/** Etiqueta de estado de caso/participación con color y texto descriptivo. */
export function CaseStatusPill({ status, className }: { status: CaseStatus; className?: string }) {
  return (
    <StatusPill tone={caseStatusTone(status)} className={className}>
      {CASE_STATUS_LABELS[status]}
    </StatusPill>
  );
}

/** Badge de nivel de fuente con texto abreviado. */
export function SourceTierBadge({ tier, className }: { tier: SourceTier; className?: string }) {
  return (
    <Badge tone={sourceTierBadgeTone(tier)} className={className}>
      {SOURCE_TIER_SHORT_LABELS[tier]}
    </Badge>
  );
}

/** Representación visual accesible de la gravedad 1–5 con texto "Gravedad n de 5". */
export function SeverityMeter({ severity, className }: { severity: number; className?: string }) {
  const clamped = Math.min(5, Math.max(1, Math.round(severity)));
  return (
    <span
      className={cn("inline-flex flex-wrap items-center gap-2 text-sm text-ink-muted", className)}
    >
      <span className="font-medium text-ink">{entitiesCopy.common.severity(clamped)}</span>
      <span aria-hidden="true" className="inline-flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((level) => (
          <span
            key={level}
            className={cn("h-3.5 w-1 rounded-full", level <= clamped ? "bg-ink" : "bg-rule")}
          />
        ))}
      </span>
    </span>
  );
}

export interface DefinitionItem {
  label: string;
  value: ReactNode;
}

/** Lista de definiciones en tarjeta/panel para metadatos editoriales. */
export function FactList({
  items,
  className,
}: {
  items: readonly DefinitionItem[];
  className?: string;
}) {
  return (
    <dl className={cn("grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2", className)}>
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-[0.6875rem] font-semibold uppercase tracking-label text-ink-faint">
            {item.label}
          </dt>
          <dd className="mt-1 break-words text-ink">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export interface MetaRowProps {
  items: readonly { label: string; value: ReactNode }[];
  className?: string;
}

/** Fila compacta de metadatos en línea para el encabezado o pie de una tarjeta. */
export function MetaRow({ items, className }: MetaRowProps) {
  return (
    <dl
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-muted",
        className,
      )}
    >
      {items.map((item) => (
        <div key={item.label} className="inline-flex flex-wrap items-baseline gap-1">
          <dt className="font-medium text-ink-faint">{item.label}:</dt>
          <dd className="min-w-0 text-ink">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function FormatDate({ value }: { value: string }) {
  return <time dateTime={value}>{formatIsoDate(value)}</time>;
}
