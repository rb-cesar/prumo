import { router } from "expo-router";
import { Button } from "@/app/components/atoms/button";

/** Onde falta um serviço conectado, um toque leva a conectar. */
export function ProfileShortcut() {
  return (
    <Button
      variant="secondary"
      label="Conectar no Perfil"
      onPress={() => router.push("/profile")}
    />
  );
}
