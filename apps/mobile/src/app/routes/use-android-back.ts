import { useLocation } from "react-router-dom";
import { closeTopmost } from "@/app/components/molecules/close-on-back";
import { useGoBack } from "@/app/components/molecules/screen";
import { leaveApp, useAndroidBackListener } from "@/queries/android-back.queries";

/** Voltar do Android: fecha o que está por cima, depois volta uma tela, e só em Hoje sai do app. */
export function useAndroidBack(): void {
  const { pathname } = useLocation();
  const goBack = useGoBack("/");

  useAndroidBackListener(() => {
    if (closeTopmost()) return;
    if (pathname === "/") leaveApp();
    else goBack();
  });
}
