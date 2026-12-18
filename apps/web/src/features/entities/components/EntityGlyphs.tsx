import type { OwnBand } from "@aco/schema";
import { cn } from "../../../lib/cn";
import { OWN_BAND_COLORS } from "../../graph/palette";

/**
 * Glifos decorativos alineados con el lenguaje visual v2 del grafo:
 * persona = círculo de papel con anillo y punto interior en el color de su
 * banda de conducta propia; organización = cuadrado redondeado ocre con marca
 * interior. Siempre son `aria-hidden`; el texto cercano aporta el significado.
 */
export function PersonGlyph({ band = "none", className }: { band?: OwnBand; className?: string }) {
  const color = OWN_BAND_COLORS[band];
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={cn("size-5 shrink-0", className)}
    >
      <circle
        cx="12"
        cy="12"
        r="8.75"
        fill="var(--color-paper-raised)"
        stroke={color}
        strokeWidth="1.75"
      />
      <circle cx="12" cy="12" r="3.25" fill={color} />
    </svg>
  );
}

export function OrganizationGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={cn("size-5 shrink-0", className)}
    >
      <rect
        x="3.25"
        y="3.25"
        width="17.5"
        height="17.5"
        rx="3.25"
        fill="var(--color-highlight-soft)"
        stroke="var(--color-highlight)"
        strokeWidth="1.5"
      />
      <path
        d="M12 7.5v9"
        stroke="var(--color-highlight)"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function EntityGlyph({
  kind,
  band,
  className,
}: {
  kind: "person" | "organization";
  band?: OwnBand;
  className?: string;
}) {
  if (kind === "person") {
    return <PersonGlyph band={band} className={className} />;
  }
  return <OrganizationGlyph className={className} />;
}

/** Glifo decorativo del eje de conducta propia (petróleo, herencia de color). */
export function OwnAxisGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false"
      className={cn("size-3.5 shrink-0", className)}
    >
      <circle cx="8" cy="8" r="5.75" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="8" cy="8" r="2.25" fill="currentColor" />
    </svg>
  );
}

/** Glifo decorativo del eje de exposición de entorno (ocre, herencia de color). */
export function ExposureAxisGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false"
      className={cn("size-3.5 shrink-0", className)}
    >
      <circle cx="5" cy="8" r="2.25" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="11" cy="8" r="2.25" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M7.25 8h1.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
