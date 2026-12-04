import { HashRouter } from "react-router-dom";
import { AppRoutes } from "./routes/app.routes";

export function App() {
  return (
    <HashRouter>
      <AppRoutes />
    </HashRouter>
  );
}
