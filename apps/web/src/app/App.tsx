import { HashRouter, Route, Routes } from "react-router-dom";
import { SiteLayout } from "../components/layout/SiteLayout";
import { DatasetProvider } from "../data";
import { CasePage } from "../pages/CasePage";
import { DataPage } from "../pages/DataPage";
import { ExplorerPage } from "../pages/ExplorerPage";
import { HomePage } from "../pages/HomePage";
import { MethodologyPage } from "../pages/MethodologyPage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { OrganizationPage } from "../pages/OrganizationPage";
import { PersonPage } from "../pages/PersonPage";
import { SourcePage } from "../pages/SourcePage";

export function App() {
  return (
    <DatasetProvider>
      <HashRouter>
        <Routes>
          <Route element={<SiteLayout />}>
            <Route index element={<HomePage />} />
            <Route path="explorar" element={<ExplorerPage />} />
            <Route path="metodologia" element={<MethodologyPage />} />
            <Route path="datos" element={<DataPage />} />
            <Route path="persona/:id" element={<PersonPage />} />
            <Route path="organizacion/:id" element={<OrganizationPage />} />
            <Route path="caso/:codigo" element={<CasePage />} />
            <Route path="fuente/:id" element={<SourcePage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </HashRouter>
    </DatasetProvider>
  );
}
