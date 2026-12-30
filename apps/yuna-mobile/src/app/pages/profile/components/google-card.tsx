import type {
  GoogleConnectionResponse,
  GoogleService,
} from "@prumo/shared/schemas/connection.schema";
import { View } from "react-native";
import { Button } from "@/app/components/atoms/button";
import { Text } from "@/app/components/atoms/text";
import { Card } from "@/app/components/molecules/card";

const SERVICES: Record<GoogleService, string> = {
  calendar: "Agenda",
  files: "Planilhas e Drive",
  mail: "Gmail",
};

const STATUS_TEXTS = {
  unavailable: "O servidor ainda não tem as credenciais do Google.",
  expired: "O acesso venceu. Conecte de novo.",
};

type Props = {
  google: GoogleConnectionResponse;
  tried: GoogleService | null;
  onConnect: (service: GoogleService) => void;
  onDisconnect: () => void;
};

/** Uma conta só, com a permissão de cada serviço pedida na linha dele. */
export function GoogleCard({ google, tried, onConnect, onDisconnect }: Props) {
  const { status, services } = google;
  const textOf = (service: GoogleService) => {
    if (services[service] === "ready") return "Conectado.";
    if (services[service] === "refused") return "O Google está recusando. Confira a API no Google.";
    return tried === service
      ? "Não foi liberado. Tente de novo e marque a caixa no Google."
      : "Não conectado.";
  };

  return (
    <Card>
      <Text variant="heading">Google</Text>
      {status === "unavailable" || status === "expired" ? (
        <Text variant="muted">{STATUS_TEXTS[status]}</Text>
      ) : null}
      {status === "unavailable"
        ? null
        : (Object.keys(SERVICES) as GoogleService[]).map((service) => (
            <View key={service} className="flex-row items-center gap-3 py-1">
              <View className="flex-1">
                <Text variant="strong">{SERVICES[service]}</Text>
                <Text variant="muted">{textOf(service)}</Text>
              </View>
              {services[service] === "ready" ? null : (
                <Button variant="secondary" label="Conectar" onPress={() => onConnect(service)} />
              )}
            </View>
          ))}
      {status === "connected" ? (
        <Button variant="danger" label="Desconectar o Google" onPress={onDisconnect} />
      ) : null}
    </Card>
  );
}
