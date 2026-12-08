import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";

/** Um cache novo, sem repetir consulta que falha. */
export function createTestQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

/** Roda um hook que usa controllers; os dados vêm do banco de teste. */
export function renderHookWithQuery<Result>(hook: () => Result) {
  const queryClient = createTestQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
  return renderHook(hook, { wrapper });
}

/** Desenha um componente que usa controllers. */
export function renderWithQuery(element: ReactNode) {
  return render(createElement(QueryClientProvider, { client: createTestQueryClient() }, element));
}
