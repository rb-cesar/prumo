import { Link, NavLink } from "react-router-dom";
import { Icon, type IconName } from "@/app/components/atoms/icon";

type Tab = { path: string; label: string; icon: IconName };

const TABS_BEFORE_CHAT: readonly Tab[] = [
  { path: "/", label: "Hoje", icon: "today" },
  { path: "/tasks", label: "Tarefas", icon: "tasks" },
];
const TABS_AFTER_CHAT: readonly Tab[] = [
  { path: "/flows", label: "Fluxos", icon: "flows" },
  { path: "/money", label: "Finanças", icon: "money" },
];

function TabLink({ path, label, icon }: Tab) {
  return (
    <NavLink className="tab" to={path} end={path === "/"}>
      <Icon name={icon} size={22} />
      {label}
    </NavLink>
  );
}

/** Navegação principal, fixa na base. O botão do meio abre o chat; a voz entra no lugar dele depois. */
export function TabBar() {
  return (
    <nav
      className="tabbar fixed inset-x-0 bottom-0 z-20 mx-auto max-w-[480px]"
      aria-label="Seções do app"
    >
      {TABS_BEFORE_CHAT.map((tab) => (
        <TabLink key={tab.path} {...tab} />
      ))}
      <Link className="tab-center" to="/chat" aria-label="Escrever para o Prumo">
        <Icon name="chat" size={28} />
      </Link>
      {TABS_AFTER_CHAT.map((tab) => (
        <TabLink key={tab.path} {...tab} />
      ))}
    </nav>
  );
}
