import { Network } from "lucide-react";
import { paths } from "../app/paths";
import { usePageTitle } from "../app/usePageTitle";
import { LinkButton } from "../components/ui/Button";
import { Container } from "../components/ui/Container";
import { EmptyState } from "../components/ui/EmptyState";
import { SectionHeading } from "../components/ui/SectionHeading";
import { copy } from "../i18n";

export function ExplorerPage() {
  usePageTitle(copy.explorer.title);

  return (
    <Container className="py-12 sm:py-16 lg:py-20">
      <SectionHeading
        as="h1"
        size="lg"
        eyebrow={copy.explorer.eyebrow}
        title={copy.explorer.title}
        description={copy.explorer.description}
      />

      <div className="mt-10">
        <EmptyState
          icon={<Network className="size-5" strokeWidth={1.75} />}
          title={copy.explorer.placeholderTitle}
          description={copy.explorer.placeholderDescription}
          action={
            <>
              <LinkButton to={paths.methodology} variant="secondary" size="sm">
                {copy.explorer.methodologyCta}
              </LinkButton>
              <LinkButton to={paths.home} variant="ghost" size="sm">
                {copy.common.backHome}
              </LinkButton>
            </>
          }
          className="min-h-80 sm:min-h-96"
        />
      </div>
    </Container>
  );
}
