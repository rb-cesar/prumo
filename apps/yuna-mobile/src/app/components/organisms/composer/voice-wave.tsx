import { useEffect, useRef, useState } from "react";
import { View } from "react-native";

/** Sobram: as mais antigas saem pela esquerda, cortadas pela largura. */
const BARS = 56;
const SAMPLE_EVERY_IN_MS = 90;

type Bar = { id: number; level: number };

const silence = (): Bar[] => Array.from({ length: BARS }, (_, id) => ({ id, level: 0 }));

/** A voz sendo registrada: uma barra por instante, na altura do volume. */
export function VoiceWave({ level }: { level: () => number }) {
  const [bars, setBars] = useState(silence);
  const read = useRef(level);
  read.current = level;

  useEffect(() => {
    const timer = setInterval(() => {
      const now = read.current();
      setBars((past) => [...past.slice(1), { id: (past.at(-1)?.id ?? 0) + 1, level: now }]);
    }, SAMPLE_EVERY_IN_MS);
    return () => clearInterval(timer);
  }, []);

  return (
    <View
      importantForAccessibility="no-hide-descendants"
      className="h-11 flex-1 flex-row items-center justify-end gap-[2px] overflow-hidden"
    >
      {bars.map((bar) => (
        <View
          key={bar.id}
          className="w-[3px] rounded-full bg-accent"
          style={{ height: 3 + bar.level * 25 }}
        />
      ))}
    </View>
  );
}
