/* As notificações do celular. No Expo Go elas não existem: só o app instalado as recebe. */

import Constants, { ExecutionEnvironment } from "expo-constants";

/**
 * Pede a permissão e devolve o endereço deste aparelho para as notificações; `null` no Expo Go ou se
 * a pessoa negar.
 */
export async function readDeviceToken(): Promise<string | null> {
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return null;
  // Só carregado aqui: o Expo Go falha já ao importar.
  const notifications = await import("expo-notifications");
  // O canal vem antes: sem ele o Android 13 nem pergunta pela permissão.
  await notifications.setNotificationChannelAsync("default", {
    name: "Avisos",
    importance: notifications.AndroidImportance.HIGH,
  });
  const { granted } = await notifications.requestPermissionsAsync();
  if (!granted) return null;
  const { data } = await notifications.getDevicePushTokenAsync();
  return String(data);
}
