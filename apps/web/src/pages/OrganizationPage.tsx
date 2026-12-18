import { useParams } from "react-router-dom";
import { paths } from "../app/paths";
import { LinkButton } from "../components/ui/Button";
import { copy } from "../i18n";
import { RoutePlaceholder } from "./RoutePlaceholder";

export function OrganizationPage() {
  const { id } = useParams<"id">();
  const page = copy.entities.organization;

  return (
    <RoutePlaceholder
      eyebrow={page.eyebrow}
      title={page.title}
      description={page.description}
      identifierLabel={page.identifierLabel}
      identifier={id}
      placeholderTitle={page.placeholderTitle}
      placeholderDescription={page.placeholderDescription}
      actions={
        <>
          <LinkButton to={paths.explorer} variant="secondary" size="sm">
            {copy.common.explore}
          </LinkButton>
          <LinkButton to={paths.home} variant="ghost" size="sm">
            {copy.common.backHome}
          </LinkButton>
        </>
      }
    />
  );
}
