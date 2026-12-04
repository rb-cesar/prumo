import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ValidationError } from "../helpers/application-error";
import { ServiceBase } from "./_service.base";

const nameSchema = z.object({ name: z.string().min(1, "name-required") });

class ExampleService extends ServiceBase {
  read(input: unknown) {
    return this.parse(nameSchema, input);
  }
}

describe("ServiceBase", () => {
  it("entrega a entrada conferida pelo schema", () => {
    expect(new ExampleService().read({ name: "Ana" })).toEqual({ name: "Ana" });
  });

  it("recusa com o motivo do primeiro problema", () => {
    expect(() => new ExampleService().read({ name: "" })).toThrow(ValidationError);
    expect(() => new ExampleService().read({ name: "" })).toThrow("name-required");
  });
});
