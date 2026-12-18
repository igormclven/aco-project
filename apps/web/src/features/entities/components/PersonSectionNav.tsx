import { useEffect, useState } from "react";
import { cn } from "../../../lib/cn";
import { entitiesCopy } from "../copy";

export interface PersonNavSection {
  id: string;
  label: string;
}

/**
 * Índice interno sticky de la ficha de persona. Desplaza sin cambiar la ruta hash,
 * mueve el foco al destino y resalta la sección activa (clic o scroll).
 */
export function PersonSectionNav({ sections }: { sections: readonly PersonNavSection[] }) {
  const [activeId, setActiveId] = useState(sections[0]?.id ?? "");
  const navCopy = entitiesCopy.person.sectionNav;

  useEffect(() => {
    if (typeof window === "undefined") return;
    let frame = 0;

    function updateActive() {
      frame = 0;
      const threshold = 180;
      let current = sections[0]?.id ?? "";
      for (const section of sections) {
        const element = document.getElementById(section.id);
        if (element === null) continue;
        if (element.getBoundingClientRect().top <= threshold) {
          current = section.id;
        }
      }
      if (current !== "") {
        setActiveId((previous) => (previous === current ? previous : current));
      }
    }

    function handleScroll() {
      if (frame !== 0) return;
      if (typeof window.requestAnimationFrame === "function") {
        frame = window.requestAnimationFrame(updateActive);
      } else {
        updateActive();
      }
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (frame !== 0 && typeof window.cancelAnimationFrame === "function") {
        window.cancelAnimationFrame(frame);
      }
    };
  }, [sections]);

  function handleJumpToSection(sectionId: string) {
    const element = document.getElementById(sectionId);
    if (element === null) return;
    setActiveId(sectionId);
    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (typeof element.scrollIntoView === "function") {
      element.scrollIntoView({
        behavior: reducedMotion ? "auto" : "smooth",
        block: "start",
      });
    }
    if (typeof (element as HTMLElement).focus === "function") {
      (element as HTMLElement).focus({ preventScroll: true });
    }
  }

  return (
    <nav
      aria-label={navCopy.label}
      className="sticky top-16 z-20 -mx-1 rounded-panel border border-rule bg-paper/95 px-2 py-2 shadow-card backdrop-blur-sm sm:top-[4.5rem]"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="hidden px-2 text-[0.6875rem] font-semibold uppercase tracking-label text-ink-faint sm:inline">
          {navCopy.title}
        </span>
        {sections.map((section) => {
          const active = section.id === activeId;
          return (
            <button
              key={section.id}
              type="button"
              aria-current={active ? "location" : undefined}
              onClick={() => handleJumpToSection(section.id)}
              className={cn(
                "inline-flex min-h-9 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                active
                  ? "bg-accent-soft text-accent-strong"
                  : "text-ink-muted hover:bg-paper-sunk hover:text-ink",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "size-1 shrink-0 rounded-full transition-colors",
                  active ? "bg-accent" : "bg-transparent",
                )}
              />
              {section.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
