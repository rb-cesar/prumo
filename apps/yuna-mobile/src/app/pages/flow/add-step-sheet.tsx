import { useState } from "react";
import { View } from "react-native";
import { Icon } from "@/app/components/atoms/icon";
import { Text } from "@/app/components/atoms/text";
import { Card } from "@/app/components/molecules/card";
import { Field } from "@/app/components/molecules/field";
import { BottomSheet } from "@/app/components/organisms/bottom-sheet";
import { ACTIONS, type CatalogEntry, TRIGGERS } from "@/app/shared/flows/catalog";
import { SERVICES, type ServiceId } from "@/app/shared/flows/services";

type Props = {
  kind: "trigger" | "action";
  onPick: (entry: CatalogEntry) => void;
  onClose: () => void;
};

const plain = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const matches = (entry: CatalogEntry, search: string) =>
  plain(`${SERVICES[entry.service].name} ${entry.title}`).includes(plain(search));

function Row({ icon, title, onPress }: { icon: ServiceId; title: string; onPress: () => void }) {
  return (
    <Card onPress={onPress} label={title}>
      <View className="flex-row items-center gap-3">
        <Icon name={SERVICES[icon].icon} color="accent" />
        <Text variant="strong" className="flex-1">
          {title}
        </Text>
      </View>
    </Card>
  );
}

/** O "+": primeiro o serviço, depois a ação dele. A busca vale para tudo. */
export function AddStepSheet({ kind, onPick, onClose }: Props) {
  const [service, setService] = useState<ServiceId | null>(null);
  const [search, setSearch] = useState("");
  const entries = kind === "trigger" ? TRIGGERS : ACTIONS;
  const services = [...new Set(entries.map((entry) => entry.service))];
  const showsServices = kind === "action" && service === null && search === "";
  const found = entries.filter(
    (entry) => (service === null || entry.service === service) && matches(entry, search),
  );

  function pickService(picked: ServiceId): void {
    const only = entries.filter((entry) => entry.service === picked);
    if (only.length === 1 && only[0]) onPick(only[0]);
    else setService(picked);
  }

  return (
    <BottomSheet
      title={kind === "trigger" ? "Quando começa?" : service ? SERVICES[service].name : "E depois?"}
      onClose={onClose}
    >
      <Field label="Buscar" value={search} onChangeText={setSearch} />
      {showsServices
        ? services.map((id) => (
            <Row key={id} icon={id} title={SERVICES[id].name} onPress={() => pickService(id)} />
          ))
        : found.map((entry) => (
            <Row
              key={entry.id}
              icon={entry.service}
              title={entry.title}
              onPress={() => onPick(entry)}
            />
          ))}
    </BottomSheet>
  );
}
