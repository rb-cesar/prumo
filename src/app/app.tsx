import { HashRouter } from "react-router-dom";
import { useAutomationRunnerController } from "@/controllers/automation.controller";
import { AppRoutes } from "./routes/app.routes";

export function App() {
  useAutomationRunnerController();
  return (
    <HashRouter>
      <AppRoutes />
    </HashRouter>
  );
}
