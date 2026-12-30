import type { GitHubStatus } from "@prumo/shared/schemas/connection.schema";
import { Button } from "@/app/components/atoms/button";
import { Text } from "@/app/components/atoms/text";
import { Card } from "@/app/components/molecules/card";
import { Field } from "@/app/components/molecules/field";

const TEXTS: Record<GitHubStatus, string> = {
  disconnected: "Não conectado. Cole uma chave criada no GitHub, com acesso a Issues.",
  connected: "Conectado.",
  expired: "O GitHub recusou a chave. Cole outra.",
};

type Props = {
  status: GitHubStatus;
  token: string;
  onChangeToken: (token: string) => void;
  onConnect: () => void;
  onDisconnect: () => void;
};

export function GitHubCard({ status, token, onChangeToken, onConnect, onDisconnect }: Props) {
  return (
    <Card>
      <Text variant="heading">GitHub</Text>
      <Text variant="muted">{TEXTS[status]}</Text>
      {status === "connected" ? (
        <Button variant="danger" label="Desconectar o GitHub" onPress={onDisconnect} />
      ) : (
        <>
          <Field
            label="Chave do GitHub"
            value={token}
            onChangeText={onChangeToken}
            secureTextEntry
            autoCapitalize="none"
          />
          <Button label="Conectar" onPress={onConnect} />
        </>
      )}
    </Card>
  );
}
