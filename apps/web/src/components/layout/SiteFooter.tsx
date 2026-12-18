import { ExternalLink } from "lucide-react";
import { CODE_LICENSE_URL, DATA_LICENSE_URL, REPO_URL } from "../../config";
import { copy } from "../../i18n";
import { Container } from "../ui/Container";
import { Wordmark } from "./Wordmark";

const footerLinkClass =
  "inline-flex items-center gap-1.5 rounded-sm text-sm text-ink-muted underline decoration-rule-strong underline-offset-4 transition-colors hover:text-ink hover:decoration-ink";

export function SiteFooter() {
  return (
    <footer className="border-t border-rule bg-paper-raised">
      <Container className="py-12 sm:py-16">
        <div className="grid gap-10 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)] md:gap-8">
          <div className="max-w-sm">
            <Wordmark />
            <p className="mt-4 text-sm leading-relaxed text-ink-muted">{copy.footer.tagline}</p>
            <p className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-accent">
              <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-accent" />
              {copy.footer.guarantees}
            </p>
          </div>

          <div>
            <h2 className="font-sans text-eyebrow font-semibold uppercase text-ink-muted">
              {copy.footer.licensesLabel}
            </h2>
            <ul className="mt-4 space-y-2.5">
              <li>
                <a
                  href={CODE_LICENSE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={footerLinkClass}
                >
                  {copy.footer.codeLicense}
                  <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
                </a>
              </li>
              <li>
                <a
                  href={DATA_LICENSE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={footerLinkClass}
                >
                  {copy.footer.dataLicense}
                  <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-sans text-eyebrow font-semibold uppercase text-ink-muted">
              {copy.footer.projectLabel}
            </h2>
            <ul className="mt-4 space-y-2.5">
              <li>
                <a
                  href={REPO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={footerLinkClass}
                >
                  {copy.footer.repository}
                  <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-rule pt-6 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between">
          <p>{copy.meta.title}</p>
          <p>{copy.footer.note}</p>
        </div>
      </Container>
    </footer>
  );
}
