import { router } from "expo-router";
import { Button } from "@/app/components/atoms/button";

/** Onde falta um serviço conectado, um toque leva a conectar. */
export function ProfileShortcut({ onLeave }: { onLeave?: () => void }) {
  const open = () => {
    // Uma folha aberta ficaria por cima do Perfil.
    onLeave?.();
    router.push("/profile");
  };
  return <Button variant="secondary" label="Conectar no Perfil" onPress={open} />;
}
