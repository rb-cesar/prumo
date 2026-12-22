import { cleanup, waitFor } from "@testing-library/react";
import { makeEdge, makeFlow, makeNode } from "trama-engine/testing";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "@/app/app";
import { TaskService } from "@/services/task.service";
import { seedFlows } from "@/tests/flows";
import { testNotifier } from "@/tests/notifier";
import { renderWithQuery } from "@/tests/render-with-query";

afterEach(cleanup);

describe("useAutomationRunnerController", () => {
  it("ao abrir o app, roda o que ficou para trás", async () => {
    await seedFlows(
      makeFlow(
        [makeNode("in", "task-created"), makeNode("out", "notify")],
        [makeEdge("in", "out")],
      ),
    );
    await new TaskService().createTask({ id: "paint", title: "Comprar tinta" });

    renderWithQuery(<App />);

    await waitFor(() => expect(testNotifier.sent).toMatchObject([{ text: "Comprar tinta" }]));
  });
});
