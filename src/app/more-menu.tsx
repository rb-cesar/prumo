import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Icon } from "../pages/_shared/components/icon";

/** De cima para baixo, na ordem em que aparecem. */
const MORE_ITEMS = [
  { path: "/history", label: "Histórico", icon: "history" },
  { path: "/goals", label: "Metas", icon: "goals" },
] as const;

/**
 * O último botão da barra (chat.md, BR-C12). Ao tocar, o próprio botão estica para cima e mostra o
 * Histórico e as Metas. Quem usa dá a ele a rota como `key`, então trocar de tela já o fecha.
 */
export function MoreMenu() {
  const { pathname } = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);
  const isShowingOneOfItsScreens = MORE_ITEMS.some((item) => item.path === pathname);

  return (
    <div className="more">
      {isOpen ? (
        <button className="more-veil" type="button" aria-label="Fechar o Mais" onClick={close} />
      ) : null}
      <div className="more-capsule" data-open={isOpen}>
        <div className="more-items" inert={!isOpen}>
          {MORE_ITEMS.map((item) => (
            <NavLink key={item.path} className="more-item" to={item.path} onClick={close}>
              <Icon name={item.icon} size={22} />
              {item.label}
            </NavLink>
          ))}
        </div>
        <button
          className="tab more-toggle"
          type="button"
          aria-expanded={isOpen}
          data-current={isShowingOneOfItsScreens}
          onClick={() => setIsOpen(!isOpen)}
        >
          <Icon name="more" size={22} />
          Mais
        </button>
      </div>
    </div>
  );
}
