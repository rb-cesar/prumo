import { View } from "react-native";
import { Chip } from "@/app/components/atoms/chip";
import { Text } from "@/app/components/atoms/text";

const EXAMPLES = [
  "O que tenho para hoje?",
  "Anota: pagar a internet, R$ 120",
  "Cria o milestone Casa",
];

/** A primeira tela, antes de qualquer pedido. A figura dela entra quando houver um desenho aprovado. */
export function Opening({ onPick }: { onPick: (request: string) => void }) {
  return (
    <View className="items-center gap-3 py-16">
      <View className="h-20 w-20 items-center justify-center rounded-full border border-line bg-surface">
        <Text variant="title" className="text-accent">
          Y
        </Text>
      </View>
      <Text variant="title">Oi, eu sou a Yuna</Text>
      <Text variant="muted">Peça por escrito: eu cuido das tarefas e dos milestones.</Text>
      <View className="items-center gap-2 pt-2">
        {EXAMPLES.map((example) => (
          <Chip key={example} label={example} isSelected={false} onPress={() => onPick(example)} />
        ))}
      </View>
    </View>
  );
}
