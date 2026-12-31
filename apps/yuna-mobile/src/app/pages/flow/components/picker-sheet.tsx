import { useState } from "react";
import { Modal, Pressable, ScrollView, TextInput, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { type FlowAction, listActions } from "trama-engine/editor";
import { Glyph } from "@/app/components/atoms/glyph";
import { GLYPHS } from "@/app/components/atoms/glyph-paths";
import { Text } from "@/app/components/atoms/text";
import { Touchable } from "@/app/components/atoms/touchable";
import {
  inPickerOrder,
  lookOf,
  SERVICES,
  type ServiceId,
  serviceOf,
} from "@/app/shared/flows/services";
import { colors } from "@/app/styles/tokens";

type Props = {
  kind: "trigger" | "action";
  onPick: (action: FlowAction) => void;
  onClose: () => void;
};

type Row = { key: string; title: string; hint: string; color: string; path: string };
type RowProps = Row & { hasMore?: boolean; onPress: () => void };

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

function PickerRow({ title, hint, color, path, hasMore, onPress }: RowProps) {
  return (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      className="min-h-[60px] flex-row items-center gap-3.5 border-b border-line p-2"
    >
      <Glyph path={path} color={color} size={28} />
      <View className="flex-1">
        <Text variant="strong">{title}</Text>
        <Text variant="muted">{hint}</Text>
      </View>
      {hasMore ? <Glyph path={GLYPHS.next} color={colors.muted} size={18} /> : null}
    </Touchable>
  );
}

const rowOf = (action: FlowAction): Row => {
  const look = lookOf(action);
  const hint = action.family === "input" ? look.hint : look.name;
  return { key: action.id, title: action.title, hint, color: look.color, path: look.path };
};

/** Os serviços e, dentro deles, o que dá para fazer. A busca vale para tudo. */
function useRows({ kind, onPick }: Props, service: ServiceId | null, search: string) {
  const actions = inPickerOrder(listActions(), kind);
  const matches = (row: Row) => plain(`${row.title} ${row.hint}`).includes(plain(search.trim()));
  const toRow = (action: FlowAction) => ({ ...rowOf(action), onPress: () => onPick(action) });
  if (kind === "trigger" || service !== null || search.trim() !== "") {
    return actions
      .filter((action) => service === null || serviceOf(action) === service)
      .map((action) => ({ ...toRow(action), hasMore: false, opens: null }))
      .filter(matches);
  }
  return [...new Set(actions.map(serviceOf))].map((id) => {
    const only = actions.filter((action) => serviceOf(action) === id);
    const single = only.length === 1 ? only[0] : undefined;
    const { name, hint, color, path } = SERVICES[id];
    return {
      key: id,
      title: name,
      hint,
      color,
      path,
      hasMore: single === undefined,
      opens: single === undefined ? id : null,
      onPress: () => (single ? onPick(single) : undefined),
    };
  });
}

export function PickerSheet(props: Props) {
  const [service, setService] = useState<ServiceId | null>(null);
  const [search, setSearch] = useState("");
  const rows = useRows(props, service, search);
  const first = props.kind === "trigger" ? "O que começa a automação?" : "O que vem depois?";

  return (
    <Modal transparent animationType="slide" onRequestClose={props.onClose}>
      <KeyboardAvoidingView
        behavior="padding"
        style={{ flex: 1, justifyContent: "flex-end", backgroundColor: colors.overlay }}
      >
        <Pressable accessibilityLabel="Fechar" className="flex-1" onPress={props.onClose} />
        <View className="h-[75%] rounded-t-[22px] border-t border-line bg-surface">
          <View className="flex-row items-center gap-1.5 px-3 pb-1.5 pt-3.5">
            {service === null ? null : (
              <Touchable accessibilityLabel="Voltar" onPress={() => setService(null)}>
                <Glyph path={GLYPHS.back} size={22} />
              </Touchable>
            )}
            <Text variant="heading" className="flex-1 pl-1 text-[17px]">
              {service === null ? first : SERVICES[service].name}
            </Text>
            <Touchable
              accessibilityLabel="Fechar"
              onPress={props.onClose}
              className="h-10 w-10 items-center justify-center rounded-full"
            >
              <Glyph path={GLYPHS.close} color={colors.muted} size={22} />
            </Touchable>
          </View>
          <TextInput
            accessibilityLabel="Buscar"
            placeholder="Buscar…"
            placeholderTextColor={colors.muted}
            value={search}
            onChangeText={setSearch}
            className="mx-4 mb-2 h-11 rounded-[10px] border border-line bg-bg px-3 font-manrope text-[14px] text-ink"
          />
          <ScrollView contentContainerClassName="px-2 pb-6" keyboardShouldPersistTaps="handled">
            {rows.map(({ key, opens, onPress, ...row }) => (
              <PickerRow
                key={key}
                {...row}
                onPress={() => {
                  if (opens === null) return onPress();
                  setService(opens);
                  setSearch("");
                }}
              />
            ))}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
