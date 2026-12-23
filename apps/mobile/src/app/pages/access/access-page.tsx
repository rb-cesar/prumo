import { Button } from "@/app/components/atoms/button";
import { FormError } from "@/app/components/atoms/form-error";
import { Field } from "@/app/components/molecules/field";
import { PageHeader } from "@/app/components/molecules/page-header";
import { useAccessPage } from "./use-access-page";

/** Onde a pessoa cola a chave de acesso, uma vez por aparelho. */
export function AccessPage() {
  const { state, view, actions } = useAccessPage();

  return (
    <div className="mx-auto flex min-h-screen max-w-[480px] flex-col">
      <PageHeader>
        <PageHeader.Eyebrow>Primeiro acesso</PageHeader.Eyebrow>
        <PageHeader.Title>Prumo</PageHeader.Title>
      </PageHeader>

      <main className="flex flex-col gap-section px-4 pt-1.5">
        <div className="card stack">
          <Field label="Chave de acesso">
            <Field.Input
              autoCapitalize="none"
              spellCheck={false}
              placeholder="prumo_…"
              value={view.keyText}
              onChange={actions.changeKey}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !state.isChecking) void actions.enter();
              }}
            />
          </Field>
          <p className="small muted">
            Cole a chave criada no computador para este aparelho. Só é preciso uma vez.
          </p>
          <FormError text={view.errorText} />
          <Button variant="primary" disabled={state.isChecking} onClick={actions.enter}>
            {state.isChecking ? "Conferindo…" : "Entrar"}
          </Button>
        </div>
      </main>
    </div>
  );
}
