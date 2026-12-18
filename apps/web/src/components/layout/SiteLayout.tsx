import { Outlet } from "react-router-dom";
import { DemoBanner } from "./DemoBanner";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { SkipLink } from "./SkipLink";

export function SiteLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <SkipLink />
      <DemoBanner />
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="flex-1">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
