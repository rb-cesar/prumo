import { useState } from "react";
import { Modal, Pressable, ScrollView, TextInput, View } from "react-native";
import { Glyph } from "@/app/components/atoms/glyph";
import { GLYPHS } from "@/app/components/atoms/glyph-paths";
import { Text } from "@/app/components/atoms/text";
import { Touchable } from "@/app/components/atoms/touchable";
import { ACTIONS, type CatalogEntry, lookOf, TRIGGERS } from "@/app/shared/flows/catalog";
import { SERVICES, type ServiceId } from "@/app/shared/flows/services";
import { colors } from "@/app/styles/tokens";

type Props = {
  kind: "trigger" | "action";
  onPick: (entry: CatalogEntry) => void;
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

const rowOf = (entry: CatalogEntry): Row => {
  const look = lookOf(entry);
  const hint = entry.service === "trigger" ? look.hint : look.name;
  return { key: entry.id, title: entry.title, hint, color: look.color, path: look.path };
};

/** Os serviços e, dentro deles, o que dá para fazer. A busca vale para tudo. */
function useRows({ kind, onPick }: Props, service: ServiceId | null, search: string) {
  const entries = kind === "trigger" ? TRIGGERS : ACTIONS;
  const matches = (row: Row) => plain(`${row.title} ${row.hint}`).includes(plain(search.trim()));
  const toRow = (entry: CatalogEntry) => ({ ...rowOf(entry), onPress: () => onPick(entry) });
  if (kind === "trigger" || service !== null || search.trim() !== "") {
    return entries
      .filter((entry) => service === null || entry.service === service)
      .map((entry) => ({ ...toRow(entry), hasMore: false, opens: null }))
      .filter(matches);
  }
  return [...new Set(entries.map((entry) => entry.service))].map((id) => {
    const only = entries.filter((entry) => entry.service === id);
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
      <View className="flex-1 justify-end bg-overlay">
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
      </View>
    </Modal>
  );
}
