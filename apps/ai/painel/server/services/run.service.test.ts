import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Config } from "../config.ts";
import { readProgress, readScore } from "../domain/output.ts";
import { stepsFor } from "../domain/pipeline.ts";
import type { ProcessRunner } from "../infra/process-runner.ts";
import { RunRepository } from "../repositories/run.repository.ts";
import { NotResumableError, RunInProgressError, RunService } from "./run.service.ts";

/** Cada etapa espera o teste mandar terminar. */
function setup() {
  const exits: ((code: number | null) => void)[] = [];
  const commands: string[] = [];
  const runner: ProcessRunner = (command, args) => {
    commands.push([command, ...args].join(" "));
    let exit: (code: number | null) => void = () => {};
    const finished = new Promise<number | null>((resolve) => {
      exit = resolve;
    });
    exits.push(exit);
    return { finished, stop: () => exit(null) };
  };
  const repository = new RunRepository(mkdtempSync(join(tmpdir(), "painel-")));
  const service = new RunService({
    repository,
    runner,
    stepsFor: () => [
      { name: "a", command: "a", args: [] },
      { name: "b", command: "b", args: [], resumeArgs: ["--retomar"] },
      { name: "c", command: "c", args: [] },
    ],
    findProblems: () => [],
    workingFolder: ".",
  });
  const settle = () => new Promise((resolve) => setImmediate(resolve));
  const exit = async (code: number) => {
    exits.at(-1)?.(code);
    await settle();
  };
  return { service, repository, exit, settle, commands };
}

describe("RunService", () => {
  it("roda as etapas em ordem e conclui", async () => {
    const { service, repository, exit } = setup();
    const { id } = service.start("ensaio");
    await exit(0);
    expect(repository.find(id)).toMatchObject({ status: "rodando", currentStep: 1 });
    await exit(0);
    await exit(0);
    expect(repository.find(id)).toMatchObject({ status: "concluido" });
  });

  it("para na etapa que falhar", async () => {
    const { service, repository, exit } = setup();
    const { id } = service.start("treino");
    await exit(1);
    expect(repository.find(id)).toMatchObject({ status: "falhou", currentStep: 0 });
  });

  it("aceita um run por vez e deixa parar", async () => {
    const { service, repository, settle } = setup();
    const { id } = service.start("treino");
    expect(() => service.start("ensaio")).toThrow(RunInProgressError);
    expect(service.stop(id)).toBe(true);
    await settle();
    expect(repository.find(id)).toMatchObject({ status: "parado" });
  });

  it("pausa e continua do treino, sem repetir o que veio antes", async () => {
    const { service, repository, exit, commands } = setup();
    const { id } = service.start("treino");
    await exit(0);
    expect(service.pause(id)).toBe(true);
    await exit(3);
    expect(repository.find(id)).toMatchObject({ status: "pausado", currentStep: 1 });

    expect(() => service.resume(id)).toThrow(NotResumableError);
    const checkpoint = join(repository.folderOf(id), "pecas-checkpoint");
    mkdirSync(checkpoint);
    writeFileSync(join(checkpoint, "estado.pt"), "");
    service.resume(id);
    await exit(0);
    await exit(0);

    expect(commands).toEqual(["a", "b", "b --retomar", "c"]);
    expect(repository.find(id)).toMatchObject({ status: "concluido" });
  });

  it("marca como interrompido o run de um painel que fechou", () => {
    const { service, repository } = setup();
    const { id } = service.start("treino");
    service.closeAbandonedRuns();
    expect(repository.find(id)).toMatchObject({ status: "interrompido" });
  });
});

describe("etapas do CRUD", () => {
  const config = { python: "py", modelFolder: "m", currentAdapter: "atual" } as Config;
  const own = { hasTraining: false, hasExam: true, hasCurrent: true };
  const argsOf = (crud: boolean) =>
    stepsFor("treino", "id", "pasta", config, own, crud).map(({ args }) => args.join(" "));

  it("gera e prova com o CRUD, e o modelo atual fica com as instruções dele", () => {
    const args = argsOf(true);
    expect(args[0]).toContain("12000 --crud");
    expect(args.some((line) => line.includes("--conjunto=crud"))).toBe(true);
    expect(args.at(-1)).not.toContain("--crud");
  });

  it("sem pedir, fica como antes", () => {
    expect(argsOf(false).join(" ")).not.toContain("crud");
  });
});

describe("saída dos scripts", () => {
  it("lê o andamento do treino e das respostas", () => {
    const training = "passo 25/2000 erro 0.1 6.50 s/passo\r\n";
    expect(readProgress(training)).toEqual({ done: 25, total: 2000 });
    expect(readProgress("1/151\n2/151\n")).toEqual({ done: 2, total: 151 });
    expect(readProgress("nada")).toBeNull();
  });

  it("lê a nota da prova", () => {
    const summary = JSON.stringify({ frases: 151, vereditos: { certa: 137 } });
    expect(readScore(summary)).toEqual({ right: 137, total: 151 });
    expect(readScore("{")).toBeNull();
  });
});
