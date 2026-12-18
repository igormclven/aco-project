import { useId } from "react";
import { cn } from "../../lib/cn";

export interface GraphBackdropProps {
  caption: string;
  northLabel: string;
  className?: string;
}

function RegistrationMark({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 16 16"
      className={cn("absolute size-4 text-rule-strong/60", className)}
    >
      <circle cx="8" cy="8" r="3" fill="none" stroke="currentColor" strokeWidth="1" />
      <path d="M8 0v16M0 8h16" fill="none" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

/**
 * Lienzo editorial detrás del canvas WebGL (que se dibuja transparente):
 * papel elevado, retícula muy sutil, marco fino y marcas de registro en las
 * esquinas. No recibe eventos de puntero.
 */
export function GraphBackdrop({ caption, northLabel, className }: GraphBackdropProps) {
  const patternId = useId();
  const majorId = useId();

  return (
    <div
      aria-hidden="true"
      data-graph-backdrop
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden bg-paper-raised",
        className,
      )}
    >
      <svg className="absolute inset-0 h-full w-full" aria-hidden="true" focusable="false">
        <defs>
          <pattern id={patternId} width="40" height="40" patternUnits="userSpaceOnUse">
            <path
              d="M 40 0 L 0 0 0 40"
              fill="none"
              stroke="var(--color-rule)"
              strokeOpacity="0.5"
              strokeWidth="1"
            />
          </pattern>
          <pattern id={majorId} width="200" height="200" patternUnits="userSpaceOnUse">
            <rect width="200" height="200" fill={`url(#${patternId})`} />
            <path
              d="M 200 0 L 0 0 0 200"
              fill="none"
              stroke="var(--color-rule-strong)"
              strokeOpacity="0.2"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${majorId})`} />
      </svg>

      <div className="absolute inset-4 border border-rule/70" />

      <RegistrationMark className="left-4 top-4 -translate-x-1/2 -translate-y-1/2" />
      <RegistrationMark className="right-4 top-4 translate-x-1/2 -translate-y-1/2" />
      <RegistrationMark className="bottom-4 left-4 -translate-x-1/2 translate-y-1/2" />
      <RegistrationMark className="bottom-4 right-4 translate-x-1/2 translate-y-1/2" />

      <p className="absolute left-7 top-5 hidden font-sans text-[0.5625rem] font-semibold uppercase tracking-label text-ink-faint sm:block">
        {caption}
      </p>
      <p className="absolute bottom-5 right-7 hidden font-sans text-[0.5625rem] font-semibold uppercase tracking-label text-ink-faint sm:block">
        {northLabel} <span aria-hidden="true">↑</span>
      </p>
    </div>
  );
}
