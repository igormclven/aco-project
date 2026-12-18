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
export function DataTable({ caption, headers, rows, size = "md", className }: DataTableProps) {
  return (
    <section
      aria-label={caption}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: el contenedor con scroll horizontal debe recibir foco para desplazarse con teclado
      tabIndex={0}
      className={cn(
        "overflow-x-auto rounded-card border border-rule bg-paper-raised shadow-card",
        className,
      )}
    >
      <table className={cn("w-full border-collapse text-left text-sm", tableMinWidth[size])}>
        <caption className="border-b border-rule bg-paper-sunk px-4 py-3 text-left text-xs font-medium text-ink-muted">
          {caption}
        </caption>
        <thead>
          <tr className="border-b border-rule">
            {headers.map((header) => (
              <th
                key={header}
                scope="col"
                className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide text-ink-muted"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-rule">
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              <th scope="row" className="px-4 py-3 align-top font-medium text-ink">
                {row[0]}
              </th>
              {row.slice(1).map((cell) => (
                <td key={cellText(cell)} className="px-4 py-3 align-top text-ink-muted">
                  {cell}
                </td>
              ))}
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
  className?: string;
}

/** Bloque de código o fórmulas sobre tinta, legible y desplazable en móvil. */
export function CodeBlock({ label, code, wrap = false, className }: CodeBlockProps) {
  return (
    <section
      aria-label={label}
      className={cn("surface-dark rounded-card bg-ink p-4 text-paper", className)}
    >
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
