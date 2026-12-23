// Roda um comando e derruba a árvore inteira dele quando é preciso parar.
import { spawn, spawnSync } from "node:child_process";

export type RunningProcess = {
  /** Código de saída; `null` se foi derrubado por um sinal. */
  finished: Promise<number | null>;
  stop(): void;
};

export type ProcessRunner = (
  command: string,
  args: string[],
  cwd: string,
  onOutput: (chunk: Buffer) => void,
) => RunningProcess;

const isWindows = process.platform === "win32";

export const runProcess: ProcessRunner = (command, args, cwd, onOutput) => {
  const child = spawn(command, args, {
    cwd,
    // Fora do Windows, o processo ganha um grupo próprio, para o sinal alcançar os filhos.
    detached: !isWindows,
    windowsHide: true,
    env: { ...process.env, PYTHONUNBUFFERED: "1", PYTHONIOENCODING: "utf-8" },
  });
  child.stdout.on("data", onOutput);
  child.stderr.on("data", onOutput);
  const finished = new Promise<number | null>((resolve) => {
    child.on("error", (error) => {
      onOutput(Buffer.from(`Não deu para rodar ${command}: ${error.message}\n`));
      resolve(1);
    });
    child.on("close", resolve);
  });
  const stop = () => {
    if (child.pid === undefined || child.exitCode !== null) return;
    if (isWindows) spawnSync("taskkill", ["/pid", String(child.pid), "/t", "/f"]);
    else process.kill(-child.pid, "SIGTERM");
  };
  return { finished, stop };
};
