import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/inter";
import "./app/styles/globals.css";
import "./app/styles/components.css";
import "./app/styles/flows.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/app";
import { wakeApi } from "./infra/api-client";
import { useAccessStore } from "./stores/access.store";
import { useAppearanceStore } from "./stores/appearance.store";

/** Sem internet, o pedido falha na hora, e a tela avisa; quando ela volta, o app pergunta de novo. */
const queryDefaults = { retry: false, networkMode: "always", refetchOnReconnect: true } as const;

/** Busca a chave antes de desenhar o app: se não der, a pessoa é avisada. */
async function start(rootElement: HTMLElement): Promise<void> {
  const root = createRoot(rootElement);
  wakeApi();
  useAppearanceStore.getState().load();
  try {
    await useAccessStore.getState().load();
    const queryClient = new QueryClient({ defaultOptions: { queries: queryDefaults } });

    root.render(
      <StrictMode>
        <QueryClientProvider client={queryClient}>
          <App />
        </QueryClientProvider>
      </StrictMode>,
    );
  } catch (error) {
    console.error(error);
    root.render(
      <main className="p-4">
        <h1 className="font-display text-app-title">Prumo</h1>
        <p className="text-small text-ink-2">Não foi possível abrir o app.</p>
      </main>,
    );
  }
}

const rootElement = document.getElementById("root");
if (rootElement === null) {
  throw new Error("Elemento #root não encontrado em index.html.");
}
void start(rootElement);
