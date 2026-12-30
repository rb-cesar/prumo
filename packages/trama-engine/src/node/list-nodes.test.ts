import { describe, expect, it } from "vitest";
import { appliedTo, arrivingFields, problemOf } from "../model/diagram.ts";
import type { FlowNode } from "../model/flow.ts";
import { columnsOf } from "../model/list.ts";
import { makeEdge, makeNode } from "../testing/flow-builders.ts";
import { shapeOutput } from "./node.ts";

const linhas = [
  { nome: "Mercado", valor: 250, dia: "2026-12-20" },
  { nome: "Luz", valor: 80, dia: "2026-12-22" },
];

const output = (node: FlowNode) => {
  const result = appliedTo(node, { linhas, limite: 100 });
  return result?.kind === "continue" ? result.output?.linhas : result;
};

const expensive = makeNode("f", "filter", {
  list: "linhas",
  column: "valor",
  kind: "number",
  comparison: "greater",
  operand: { from: "field", name: "limite" },
});

describe("Filter e Map", () => {
  it("fica só com os itens que passam", () => {
    expect(output(expensive)).toEqual([linhas[0]]);
  });

  it("monta as colunas, mantendo número e data quando o dado vai sozinho", () => {
    const node = makeNode("m", "map", {
      list: "linhas",
      columns: [
        { name: "Valor", value: { from: "field", name: "valor" } },
        { name: "Dia", value: { from: "template", parts: [{ field: "dia", kind: "date" }] } },
        {
          name: "Conta",
          value: {
            from: "template",
            parts: [{ text: "Pagar " }, { field: "nome", kind: "text" }],
          },
        },
      ],
    });
    expect(output(node)).toEqual([
      { Valor: 250, Dia: "2026-12-20", Conta: "Pagar Mercado" },
      { Valor: 80, Dia: "2026-12-22", Conta: "Pagar Luz" },
    ]);
  });

  it("acusa um item que não dá para comparar, em vez de sumir com ele", () => {
    const node = makeNode("f", "filter", { ...expensive.settings, column: "nome" } as never);
    expect(output(node)).toMatchObject({ kind: "fail", reason: "invalid-data" });
  });

  it("um Node entrega uma lista, e o Filter a recebe com o tipo certo", () => {
    const source = makeNode("n", "node", {
      outputs: [{ name: "linhas", kind: "list" }],
      sampleOutput: { linhas },
      body: "return { linhas: [] };",
    });
    const diagram = { nodes: [source, expensive], edges: [makeEdge("n", "f")] };
    expect(arrivingFields(diagram, "f")).toEqual([
      { name: "linhas", kind: "list", example: linhas },
    ]);
    expect(columnsOf(linhas).map((column) => column.kind)).toEqual(["text", "number", "date"]);
    expect(problemOf(diagram)?.reason).toBe("no-input");
  });

  it("não aceita lista dentro de célula", () => {
    const outputs = [{ name: "linhas", kind: "list" as const }];
    expect(shapeOutput(outputs, { linhas: [["a", 1]] }).ok).toBe(true);
    expect(shapeOutput(outputs, { linhas: [{ a: [1] }] }).ok).toBe(false);
  });
});
