import { useParams } from "react-router-dom";
import { paths } from "../app/paths";
import { LinkButton } from "../components/ui/Button";
import { copy } from "../i18n";
import { RoutePlaceholder } from "./RoutePlaceholder";

export function CasePage() {
  const { codigo } = useParams<"codigo">();
  const page = copy.entities.case;

  return (
    <RoutePlaceholder
      eyebrow={page.eyebrow}
      title={page.title}
      description={page.description}
      identifierLabel={page.identifierLabel}
      identifier={codigo}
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
