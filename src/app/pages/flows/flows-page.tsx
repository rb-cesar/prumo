import { EmptyCard } from "@/app/components/molecules/empty-card";
import { Screen } from "@/app/components/templates/screen";

/** O lugar da automação: a tela de verdade entra com ela. */
export function FlowsPage() {
  return (
    <Screen>
      <Screen.Header title="Fluxos" subtitle="nenhum fluxo" />
      <Screen.Body>
        <EmptyCard title="Os fluxos vêm aí" hint="Aqui você vai montar o que o app faz sozinho." />
      </Screen.Body>
    </Screen>
  );
}
