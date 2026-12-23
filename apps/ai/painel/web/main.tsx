import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/inter";
// O visual é o do app: os mesmos tokens e as mesmas classes.
import "../../../mobile/src/app/styles/tokens.css";
import "../../../mobile/src/app/styles/components.css";
import "./styles/panel.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app.tsx";

const rootElement = document.getElementById("root");
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
