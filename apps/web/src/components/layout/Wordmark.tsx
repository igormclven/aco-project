import { Link } from "react-router-dom";
import { paths } from "../../app/paths";
import { copy } from "../../i18n";
import { cn } from "../../lib/cn";

export interface WordmarkProps {
  className?: string;
  onClick?: () => void;
}

/** Marca editorial ACO + Observatorio Anticorrupción, enlazada al inicio. */
export function Wordmark({ className, onClick }: WordmarkProps) {
  return (
    <Link
      to={paths.home}
      onClick={onClick}
      className={cn("group inline-flex min-w-0 items-baseline gap-2.5 rounded-sm py-1", className)}
    >
      <span className="font-display text-2xl font-semibold leading-none tracking-tight text-ink transition-colors group-hover:text-accent">
        {copy.app.name}
      </span>
      <span className="max-w-[7.5rem] text-[0.6875rem] font-medium uppercase leading-tight tracking-label text-ink-muted sm:max-w-none sm:text-xs">
        {copy.app.tagline}
      </span>
    </Link>
  );
}
