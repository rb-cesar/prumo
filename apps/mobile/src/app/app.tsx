import { HashRouter } from "react-router-dom";
import { useAccessStore } from "@/stores/access.store";
import { AccessPage } from "./pages/access/access-page";
import { AppRoutes } from "./routes/app.routes";

/** Sem uma chave de acesso que vale, a única tela é a de colar a chave. */
export function App() {
  const hasAccess = useAccessStore((state) => state.accessKey !== null);
  if (!hasAccess) return <AccessPage />;
  return (
    <HashRouter>
      <AppRoutes />
    </HashRouter>
  );
}
