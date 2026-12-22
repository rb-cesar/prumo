import { useLocation, useNavigate } from "react-router-dom";

/** Volta para a tela de onde a pessoa veio; se o app abriu direto nesta, vai para `fallbackPath`. */
export function useGoBack(fallbackPath: string): () => void {
  const navigate = useNavigate();
  const location = useLocation();
  return () => {
    if (location.key === "default") navigate(fallbackPath, { replace: true });
    else navigate(-1);
  };
}
