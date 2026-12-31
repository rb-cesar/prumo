import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HOLD_IN_MS, Orchestrator, type Situation } from "./orchestrator.ts";

const QUIET: Situation = {
  failed: false,
  answering: false,
  speaking: false,
  recording: false,
  typedLength: 0,
  reply: null,
};

function setup() {
  const commands: string[] = [];
  const orchestrator = new Orchestrator({
    react: (reaction) => commands.push(reaction),
    follow: (length) => commands.push(`follow ${length}`),
    talk: (isTalking) => commands.push(`talk ${isTalking}`),
  });
  const see = (change: Partial<Situation>) => orchestrator.update({ ...QUIET, ...change });
  return { commands, see };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("Orchestrator", () => {
  it("só manda comando quando algo muda, e os olhos seguem o que se escreve", () => {
    const { commands, see } = setup();

    see({});
    see({});
    see({ typedLength: 1 });
    see({ typedLength: 2 });
    see({ typedLength: 2 });

    expect(commands).toEqual(["idle", "attentive", "follow 1", "follow 2"]);
  });

  it("pensa até o texto chegar, e então mexe a boca", () => {
    const { commands, see } = setup();

    see({ answering: true });
    see({ answering: true, speaking: true });
    see({});

    expect(commands).toEqual(["thinking", "idle", "talk true", "talk false"]);
  });

  it("mostra as emoções uma por vez, cada uma pelo tempo mínimo", () => {
    const { commands, see } = setup();

    see({ reply: { id: "a", reactions: ["happy"] } });
    see({ reply: { id: "a", reactions: ["happy", "happy"] } });
    expect(commands).toEqual(["happy"]);

    vi.advanceTimersByTime(HOLD_IN_MS);
    expect(commands).toEqual(["happy", "happy"]);

    vi.advanceTimersByTime(HOLD_IN_MS);
    expect(commands).toEqual(["happy", "happy", "idle"]);
  });

  it("um erro interrompe a fila", () => {
    const { commands, see } = setup();
    const reply = { id: "a", reactions: ["happy", "shy"] } as const;

    see({ reply });
    see({ reply, failed: true });
    vi.advanceTimersByTime(HOLD_IN_MS * 3);

    expect(commands).toEqual(["happy", "worried"]);
  });
});
