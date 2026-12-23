import { createElement } from "react";
import { MemoryRouter } from "react-router-dom";
import { AppRoutes } from "@/app/routes/app.routes";
import { renderWithQuery } from "./render-with-query";

/** O app aberto num endereço, com todas as telas. */
export const openAppAt = (path: string) =>
  renderWithQuery(
    createElement(MemoryRouter, { initialEntries: [path] }, createElement(AppRoutes)),
  );
