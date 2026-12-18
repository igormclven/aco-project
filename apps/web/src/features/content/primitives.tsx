import { isValidElement, type ReactNode } from "react";
import { cn } from "../../lib/cn";

export type TableSize = "sm" | "md" | "lg";

const tableMinWidth: Record<TableSize, string> = {
  sm: "min-w-[18rem]",
  md: "min-w-[28rem]",
  lg: "min-w-[44rem]",
};

export interface DataTableProps {
  caption: string;
  headers: readonly string[];
  rows: readonly (readonly ReactNode[])[];
  size?: TableSize;
  numericColumns?: readonly number[];
  className?: string;
}

function cellText(cell: ReactNode): string {
  if (typeof cell === "string" || typeof cell === "number") return String(cell);
  if (isValidElement(cell)) {
    const props = cell.props as { children?: ReactNode };
    return cellText(props.children);
  }
  if (Array.isArray(cell)) return cell.map(cellText).join("");
  return "celda";
}

function rowKey(row: readonly ReactNode[]): string {
  return row.map(cellText).join("§");
}

/** Tabla editorial con `<caption>`, cabecera de fila y scroll horizontal accesible. */
export function DataTable({
  caption,
  headers,
  rows,
  size = "md",
  numericColumns = [],
  className,
}: DataTableProps) {
  return (
    <section
      aria-label={caption}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: el contenedor con scroll horizontal debe recibir foco para desplazarse con teclado
      tabIndex={0}
      className={cn(
        "min-w-0 overflow-x-auto rounded-card border border-rule bg-paper-raised shadow-card",
        className,
      )}
    >
      <table className={cn("w-full border-collapse text-left text-sm", tableMinWidth[size])}>
        <caption className="border-b border-rule bg-paper-sunk px-4 py-2.5 text-left text-xs font-semibold text-ink-muted">
          {caption}
        </caption>
        <thead>
          <tr className="border-b border-rule">
            {headers.map((header, index) => (
              <th
                key={header}
                scope="col"
                className={cn(
                  "whitespace-nowrap px-4 py-2.5 text-[0.6875rem] font-semibold uppercase tracking-label text-ink-faint",
                  numericColumns.includes(index) && "text-right",
                )}
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-rule/80">
          {rows.map((row) => (
            <tr key={rowKey(row)} className="even:bg-paper/45">
              <th scope="row" className="px-4 py-2.5 align-top font-medium text-ink">
                {row[0]}
              </th>
              {row.slice(1).map((cell, offset) => {
                const columnIndex = offset + 1;
                return (
                  <td
                    key={cellText(cell)}
                    className={cn(
                      "px-4 py-2.5 align-top text-ink-muted",
                      numericColumns.includes(columnIndex) && "text-right tabular-nums",
                    )}
                  >
                    {cell}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export interface CodeBlockProps {
  label: string;
  code: string;
  wrap?: boolean;
  variant?: "formula" | "terminal";
  className?: string;
}

/** Bloque de fórmula editorial o de comandos de terminal, legible y accesible. */
export function CodeBlock({
  label,
  code,
  wrap = false,
  variant = "formula",
  className,
}: CodeBlockProps) {
  if (variant === "terminal") {
    return (
      <section
        aria-label={label}
        className={cn(
          "surface-dark relative overflow-hidden rounded-card bg-ink p-4 text-paper shadow-card sm:p-5",
          className,
        )}
      >
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-highlight" />
        <pre
          className={cn(
            "font-mono text-xs leading-relaxed sm:text-sm",
            wrap ? "whitespace-pre-wrap break-words" : "overflow-x-auto",
          )}
        >
          <code>{code}</code>
        </pre>
      </section>
    );
  }

  return (
    <section
      aria-label={label}
      className={cn(
        "relative overflow-hidden rounded-card border border-rule bg-paper-raised shadow-card",
        className,
      )}
    >
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-accent/70" />
      <pre
        className={cn(
          "px-4 py-3.5 pl-5 font-mono text-xs leading-relaxed text-ink sm:text-sm",
          wrap ? "whitespace-pre-wrap break-words" : "overflow-x-auto",
        )}
      >
        <code>{code}</code>
      </pre>
    </section>
  );
}

export interface ProseProps {
  children: ReactNode;
  className?: string;
}

/** Párrafo de lectura con ancho editorial controlado. */
export function Prose({ children, className }: ProseProps) {
  return (
    <p className={cn("max-w-prose text-base leading-relaxed text-ink-muted", className)}>
      {children}
    </p>
  );
}

export interface BulletListProps {
  items: readonly ReactNode[];
  ordered?: boolean;
  className?: string;
}

/** Lista numerada o con viñetas con ritmo editorial. */
export function BulletList({ items, ordered = false, className }: BulletListProps) {
  const ListTag = ordered ? "ol" : "ul";
  return (
    <ListTag
      className={cn(
        "max-w-prose space-y-2.5 text-base leading-relaxed text-ink-muted",
        ordered
          ? "list-decimal pl-5 marker:font-medium marker:text-accent"
          : "list-disc pl-5 marker:text-accent",
        className,
      )}
    >
      {items.map((item) => (
        <li key={cellText(item)}>{item}</li>
      ))}
    </ListTag>
  );
}
