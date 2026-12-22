import { Button } from "@/app/components/atoms/button";

type LoadErrorProps = { title: string; onReload: () => void };

/** O que a tela mostra quando não conseguiu carregar. */
export function LoadError({ title, onReload }: LoadErrorProps) {
  return (
    <>
      <div className="card">
        <div className="empty">
          <strong>{title}</strong>
          Confira a internet e tente de novo.
        </div>
      </div>
      <Button variant="secondary" onClick={onReload}>
        Tentar de novo
      </Button>
    </>
  );
}
