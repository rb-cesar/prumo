import { View } from "react-native";
import { Button } from "@/app/components/atoms/button";
import { Text } from "@/app/components/atoms/text";
import { Card } from "@/app/components/molecules/card";
import { useApprovals } from "./use-approvals";

/** O que os fluxos querem fazer e espera o seu ok. `flowId` mostra só o de um fluxo. */
export function Approvals({ flowId }: { flowId?: string }) {
  const { approvals, errorText, answer } = useApprovals(flowId);

  return (
    <>
      {errorText === null ? null : <Text variant="danger">{errorText}</Text>}
      {approvals.map((approval) => (
        <Card key={approval.key}>
          <Text variant="strong">{approval.flowName} espera o seu ok</Text>
          <Text variant="muted">{approval.actions}</Text>
          <View className="mt-2 flex-row gap-2">
            <Button label="Aprovar" onPress={() => void answer("approve", approval.stepIds)} />
            <Button
              variant="secondary"
              label="Recusar"
              onPress={() => void answer("refuse", approval.stepIds)}
            />
          </View>
        </Card>
      ))}
    </>
  );
}
