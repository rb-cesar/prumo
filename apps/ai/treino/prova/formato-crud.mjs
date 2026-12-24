// A trava do formato com as operações novas: o mesmo desenho de criar da API, mais um para cada ação nova.

const nullable = (schema) => ({ anyOf: [schema, { type: "null" }] });
const object = (properties, required = Object.keys(properties)) => ({
  type: "object",
  properties,
  required,
  additionalProperties: false,
});

const time = nullable({ type: "string", pattern: "^([01][0-9]|2[0-3]):[0-5][0-9]$" });
const days = nullable({ type: "integer" });
const amount = nullable({ type: "number" });
const target = object({
  type: nullable({ enum: ["task", "milestone"] }),
  name: { type: "string" },
  days,
  status: nullable({ enum: ["open", "done", "late"] }),
  amount,
});
const changes = object(
  {
    title: { type: "string" },
    days,
    time,
    amount,
    direction: nullable({ enum: ["expense", "income"] }),
    done: { type: "boolean" },
    priority: { enum: ["high", "medium", "low"] },
    milestone: nullable({ type: "string" }),
  },
  [],
);

const sourceText = { type: "string" };
const operation = (action, properties) =>
  object({ sourceText, action: { const: action }, ...properties });

/** `creationSchema` é o de `AnswerFormat` da API; a resposta passa a aceitar também as ações novas. */
export function crudSchema(creationSchema) {
  const schema = structuredClone(creationSchema);
  const creation = schema.properties.items.items;
  schema.properties.items.items = {
    anyOf: [
      creation,
      operation("find", { target }),
      operation("update", { target, changes }),
      operation("delete", { target }),
      operation("createMilestone", { description: { type: "string" }, days }),
    ],
  };
  return schema;
}
