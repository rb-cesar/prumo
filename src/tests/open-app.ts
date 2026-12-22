import { createElement } from "react";
import { MemoryRouter } from "react-router-dom";
import { AppRoutes } from "@/app/routes/app.routes";
import { renderWithQuery } from "./render-with-query";

/** Abre o app inteiro num endereço, com os dados do banco de teste. */
export function openAppAt(path: string) {
  return renderWithQuery(
    createElement(MemoryRouter, { initialEntries: [path] }, createElement(AppRoutes)),
  );
}
