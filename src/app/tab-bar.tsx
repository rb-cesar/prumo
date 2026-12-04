import { NavLink, useLocation } from "react-router-dom";
import { Icon } from "../pages/_shared/components/icon";
import { MoreMenu } from "./more-menu";

const TABS = [
  { path: "/", label: "Hoje", icon: "today" },
  { path: "/tasks", label: "Tarefas", icon: "tasks" },
  { path: "/money", label: "Finanças", icon: "money" },
  { path: "/chat", label: "Chat", icon: "chat" },
] as const;

/** Navegação principal, fixa na base. O que precisa estar a um toque tem aba; o resto fica no Mais. */
export function TabBar() {
  const { pathname } = useLocation();

  return (
    <nav
      className="tabbar fixed inset-x-0 bottom-0 z-20 mx-auto max-w-[480px]"
      aria-label="Seções do app"
    >
      {TABS.map((tab) => (
        <NavLink key={tab.path} className="tab" to={tab.path} end>
          <Icon name={tab.icon} size={22} />
          {tab.label}
        </NavLink>
      ))}
      <MoreMenu key={pathname} />
    </nav>
  );
}
