import { Database, ExternalLink } from "lucide-react";
import { paths } from "../app/paths";
import { usePageTitle } from "../app/usePageTitle";
import { LinkButton } from "../components/ui/Button";
import { Container } from "../components/ui/Container";
import { EmptyState } from "../components/ui/EmptyState";
import { SectionHeading } from "../components/ui/SectionHeading";
import { REPO_URL } from "../config";
import { copy } from "../i18n";

export function DataPage() {
  usePageTitle(copy.data.title);

  return (
    <Container className="py-12 sm:py-16 lg:py-20">
      <SectionHeading
        as="h1"
        size="lg"
        eyebrow={copy.data.eyebrow}
        title={copy.data.title}
        description={copy.data.description}
      />

      <div className="mt-10">
        <EmptyState
          icon={<Database className="size-5" strokeWidth={1.75} />}
          title={copy.data.placeholderTitle}
          description={copy.data.placeholderDescription}
          action={
            <>
              <LinkButton
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                variant="secondary"
                size="sm"
              >
                {copy.data.repositoryCta}
                <ExternalLink aria-hidden="true" className="size-4" strokeWidth={1.75} />
              </LinkButton>
              <LinkButton to={paths.methodology} variant="ghost" size="sm">
                {copy.data.methodologyCta}
              </LinkButton>
            </>
          }
        />
      </div>
    </Container>
  );
}
