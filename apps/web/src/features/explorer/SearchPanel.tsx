import type { SearchEntry, SearchEntryKind } from "@aco/schema";
import { Building2, FileText, Info, Search, User, X } from "lucide-react";
import { type KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from "react";
import type { SearchEngine } from "../../data";
import { explorerCopy } from "./copy";

const SEARCH_DEBOUNCE_MS = 160;
const SEARCH_RESULT_LIMIT = 8;

const kindIcons: Record<SearchEntryKind, typeof User> = {
  person: User,
  organization: Building2,
  case: FileText,
};

function useDebouncedValue<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export interface SearchPanelProps {
  engine: SearchEngine;
  onSelectEntry: (entry: SearchEntry) => void;
}

/** Buscador con debounce, resultados por tipo y navegación básica por teclado. */
export function SearchPanel({ engine, onSelectEntry }: SearchPanelProps) {
  const inputId = useId();
  const resultsId = useId();
  const helpId = useId();
  const keyboardHintId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, SEARCH_DEBOUNCE_MS);

  const hasQuery = query.trim().length > 0;
  const searching = hasQuery && debouncedQuery !== query;
  const trimmedDebounced = debouncedQuery.trim();

  const results = useMemo(
    () =>
      trimmedDebounced.length === 0
        ? []
        : engine.search(trimmedDebounced, { limit: SEARCH_RESULT_LIMIT }),
    [engine, trimmedDebounced],
  );

  const showResults = hasQuery && !searching && results.length > 0;
  const showEmpty = hasQuery && !searching && trimmedDebounced.length > 0 && results.length === 0;

  function focusResult(index: number) {
    const buttons = resultsRef.current?.querySelectorAll<HTMLButtonElement>("button");
    if (!buttons || buttons.length === 0) return;
    const normalized = ((index % buttons.length) + buttons.length) % buttons.length;
    buttons[normalized]?.focus();
  }

  function handleChoose(entry: SearchEntry) {
    onSelectEntry(entry);
    setQuery("");
    inputRef.current?.focus();
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape" && (query.length > 0 || results.length > 0)) {
      event.preventDefault();
      event.stopPropagation();
      setQuery("");
      return;
    }
    if (event.key === "ArrowDown" && showResults) {
      event.preventDefault();
      focusResult(0);
    }
  }

  function handleResultKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      setQuery("");
      inputRef.current?.focus();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      focusResult(index + 1);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (index === 0) inputRef.current?.focus();
      else focusResult(index - 1);
    }
  }

  return (
    <section aria-label={explorerCopy.search.heading}>
      <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-ink">
        {explorerCopy.search.label}
      </label>
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint"
          strokeWidth={1.75}
        />
        <input
          ref={inputRef}
          id={inputId}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleInputKeyDown}
          placeholder={explorerCopy.search.placeholder}
          autoComplete="off"
          spellCheck={false}
          aria-controls={resultsId}
          aria-describedby={`${helpId} ${keyboardHintId}`}
          className="min-h-11 w-full rounded-md border border-rule-strong bg-paper-raised py-2 pl-9 pr-11 text-sm text-ink placeholder:text-ink-faint focus-visible:border-accent [&::-webkit-search-cancel-button]:appearance-none"
        />
        {query.length > 0 ? (
          <button
            type="button"
            aria-label={explorerCopy.search.clear}
            className="absolute right-0 top-0 inline-flex size-11 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-paper-sunk hover:text-ink"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
          >
            <X aria-hidden="true" className="size-4" strokeWidth={1.75} />
          </button>
        ) : null}
      </div>

      {!hasQuery ? (
        <p
          id={helpId}
          className="mt-2 flex items-start gap-2 text-xs leading-relaxed text-ink-muted"
        >
          <Info
            aria-hidden="true"
            className="mt-0.5 size-3.5 shrink-0 text-accent"
            strokeWidth={1.75}
          />
          <span>{explorerCopy.search.help}</span>
        </p>
      ) : (
        <p id={helpId} className="sr-only">
          {explorerCopy.search.help}
        </p>
      )}
      <p id={keyboardHintId} className="sr-only">
        {explorerCopy.search.keyboardHint}
      </p>

      {searching ? (
        <p className="mt-2 text-xs text-ink-muted" aria-live="polite">
          {explorerCopy.search.searching}
        </p>
      ) : null}

      <div id={resultsId} aria-live="polite">
        {showResults ? (
          <ul
            ref={resultsRef}
            aria-label={explorerCopy.search.resultsLabel}
            className="mt-2 overflow-hidden rounded-md border border-rule bg-paper-raised shadow-card"
          >
            {results.map((entry, index) => {
              const Icon = kindIcons[entry.kind];
              return (
                <li
                  key={`${entry.kind}:${entry.id}`}
                  className="border-b border-rule last:border-b-0"
                >
                  <button
                    type="button"
                    className="flex min-h-11 w-full items-start gap-3 px-3 py-2.5 text-left transition-colors hover:bg-paper-sunk focus-visible:bg-paper-sunk"
                    onClick={() => handleChoose(entry)}
                    onKeyDown={(event) => handleResultKeyDown(event, index)}
                  >
                    <span
                      aria-hidden="true"
                      className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border border-rule bg-paper text-accent"
                    >
                      <Icon className="size-3.5" strokeWidth={1.75} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium leading-snug text-ink">
                        {entry.title}
                      </span>
                      <span className="mt-0.5 block text-xs leading-snug text-ink-muted">
                        {entry.subtitle}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}

        {showEmpty ? (
          <p className="mt-2 rounded-md border border-dashed border-rule-strong bg-paper px-3 py-3 text-xs leading-relaxed text-ink-muted">
            {explorerCopy.search.empty(trimmedDebounced)}
          </p>
        ) : null}
      </div>
    </section>
  );
}
