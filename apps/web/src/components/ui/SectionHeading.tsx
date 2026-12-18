import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

export type SectionHeadingTag = "h1" | "h2" | "h3";
export type SectionHeadingSize = "lg" | "md" | "sm";
export type SectionHeadingTone = "light" | "dark";

export interface SectionHeadingProps {
  title: ReactNode;
  eyebrow?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  as?: SectionHeadingTag;
  size?: SectionHeadingSize;
  align?: "left" | "center";
  tone?: SectionHeadingTone;
  id?: string;
  className?: string;
}

const sizeClasses: Record<SectionHeadingSize, string> = {
  lg: "text-title",
  md: "text-subtitle",
  sm: "text-heading",
};

const toneClasses: Record<
  SectionHeadingTone,
  { eyebrow: string; rule: string; title: string; description: string }
> = {
  light: {
    eyebrow: "text-accent",
    rule: "bg-accent",
    title: "text-ink",
    description: "text-ink-muted",
  },
  dark: {
    eyebrow: "text-highlight-soft",
    rule: "bg-highlight-soft",
    title: "text-paper",
    description: "text-paper/80",
  },
};

/** Cabecera editorial reutilizable: antetítulo, título, descripción y acciones. */
export function SectionHeading({
  title,
  eyebrow,
  description,
  actions,
  as: Heading = "h2",
  size = "md",
  align = "left",
  tone = "light",
  id,
  className,
}: SectionHeadingProps) {
  const centered = align === "center";
  const palette = toneClasses[tone];

  return (
    <div
      className={cn(
        "flex flex-col gap-5",
        !centered && "md:flex-row md:items-end md:justify-between",
        centered && "items-center text-center",
        className,
      )}
    >
      <div className={cn("max-w-3xl", centered && "flex flex-col items-center")}>
        {eyebrow ? (
          <p
            className={cn(
              "flex items-center gap-2.5 text-eyebrow font-semibold uppercase",
              palette.eyebrow,
            )}
          >
            <span aria-hidden="true" className={cn("h-px w-6 shrink-0", palette.rule)} />
            {eyebrow}
          </p>
        ) : null}
        <Heading
          id={id}
          className={cn(
            "font-display font-medium",
            eyebrow ? "mt-3" : undefined,
            sizeClasses[size],
            palette.title,
          )}
        >
          {title}
        </Heading>
        {description ? (
          <p
            className={cn(
              "mt-4 max-w-prose text-base leading-relaxed sm:text-lg",
              palette.description,
            )}
          >
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className={cn("flex shrink-0 flex-wrap gap-3", centered && "justify-center")}>
          {actions}
        </div>
      ) : null}
    </div>
  );
}
