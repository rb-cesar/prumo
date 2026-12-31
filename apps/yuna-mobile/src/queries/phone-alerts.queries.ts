/* Com a chave aceita, o aparelho diz à Yuna para onde mandar as notificações. */

import { useEffect } from "react";
import { handleError } from "../helpers/handle-error";
import { readDeviceToken } from "../infra/phone-alerts";
import { yunaDevices } from "../infra/yuna-client";

export function usePhoneAlerts(accessKey: string | null): void {
  useEffect(() => {
    if (accessKey === null) return;
    void handleError(async () => {
      const token = await readDeviceToken();
      if (token !== null) await yunaDevices.add(token);
      // Sem rede ou sem o Firebase, o app segue; tenta de novo na próxima abertura.
    }).catch((error) => console.error(error));
  }, [accessKey]);
}
