import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { type Services, ServicesProvider } from "@/controllers/_controller.context";

/** Roda um hook de tela ou de componente com os services do teste e um cache novo. */
export function renderHookWithServices<Result>(hook: () => Result, services: Partial<Services>) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(
      QueryClientProvider,
      { client: queryClient },
      // Cada teste entrega só o que o hook pede.
      createElement(ServicesProvider, { services: services as Services, children }),
    );
  return renderHook(hook, { wrapper });
}
