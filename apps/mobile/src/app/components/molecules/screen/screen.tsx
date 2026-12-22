import type { ReactNode } from "react";
import { Icon, type IconName } from "@/app/components/atoms/icon";
import { LoadError } from "@/app/components/molecules/load-error";
import { useReloadQueries } from "@/queries/_queries.base";
import { useGoBack } from "./use-go-back";

/**
 * A base de uma tela: `Screen.Header` nas telas das abas ou `Screen.BackBar` nas que se abrem por cima,
 * `Screen.Body` com o conteúdo e, se houver, `Screen.ActionBar` presa embaixo.
 */
function ScreenRoot({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex min-h-screen max-w-[480px] flex-col">{children}</div>;
}

type HeaderProps = {
  title: string;
  subtitle: string | null;
  /** A marca do app, só na tela inicial. */
  hasBrand?: boolean;
  /** O botão à direita. */
  children?: ReactNode;
};

function ScreenHeader({ title, subtitle, hasBrand = false, children }: HeaderProps) {
  return (
    <header className="app-header">
      <div>
        {hasBrand ? (
          <svg className="brand-mark" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M10.5 0h3v4h4l2 5.5L12 23 4.5 9.5 6.5 4h4z" />
          </svg>
        ) : null}
        <h1 className="app-title">{title}</h1>
        {/* O espaço fica guardado enquanto carrega, para o conteúdo não pular. */}
        <p className="app-subtitle">{subtitle ?? "\u00a0"}</p>
      </div>
      {children}
    </header>
  );
}

type IconButtonProps = { icon: IconName; label: string; onClick: () => void };

function ScreenIconButton({ icon, label, onClick }: IconButtonProps) {
  return (
    <button className="icon-button" type="button" aria-label={label} onClick={onClick}>
      <Icon name={icon} size={22} />
    </button>
  );
}

type BackBarProps = {
  title: string;
  /** Para onde ir quando não há tela anterior. */
  fallbackPath: string;
  children?: ReactNode;
};

function ScreenBackBar({ title, fallbackPath, children }: BackBarProps) {
  const goBack = useGoBack(fallbackPath);
  return (
    <div className="back-bar">
      <button className="back-button" type="button" aria-label="Voltar" onClick={goBack}>
        <Icon name="arrowLeft" size={24} />
      </button>
      <span className="grow">{title}</span>
      {children}
    </div>
  );
}

function ScreenBody({ children }: { children: ReactNode }) {
  return <main className="flex flex-col gap-section px-4 pb-32 pt-1">{children}</main>;
}

/** O que a tela mostra enquanto lê os dados, ou se não conseguir. */
function ScreenStatus({ status }: { status: "loading" | "error" | "ready" }) {
  const reload = useReloadQueries();
  if (status === "loading") return <p className="small muted">Carregando…</p>;
  if (status === "error") {
    return <LoadError title="Não foi possível carregar" onReload={reload} />;
  }
  return null;
}

function ScreenActionBar({ children }: { children: ReactNode }) {
  return (
    <div className="action-bar fixed inset-x-0 bottom-0 z-20 mx-auto max-w-[480px]">{children}</div>
  );
}

export const Screen = Object.assign(ScreenRoot, {
  Header: ScreenHeader,
  IconButton: ScreenIconButton,
  BackBar: ScreenBackBar,
  Body: ScreenBody,
  Status: ScreenStatus,
  ActionBar: ScreenActionBar,
});
