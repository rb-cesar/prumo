import { useEffect, useState } from "react";

/** Sobram: as mais antigas saem pela esquerda, cortadas pela largura. */
const BARS = 64;
const SAMPLE_EVERY_IN_MS = 90;

type Bar = { id: number; level: number };

const silence = (): Bar[] => Array.from({ length: BARS }, (_, id) => ({ id, level: 0 }));

/** A voz sendo registrada: uma barra por instante, na altura do volume. */
export function VoiceWave({ level }: { level: () => number }) {
  const [bars, setBars] = useState(silence);

  useEffect(() => {
    const timer = setInterval(() => {
      const now = level();
      setBars((past) => [...past.slice(1), { id: (past.at(-1)?.id ?? 0) + 1, level: now }]);
    }, SAMPLE_EVERY_IN_MS);
    return () => clearInterval(timer);
  }, [level]);

  return (
    <div className="chat-wave" aria-hidden="true">
      {bars.map((bar) => (
        <span key={bar.id} style={{ height: `${3 + bar.level * 25}px` }} />
      ))}
    </div>
  );
}
