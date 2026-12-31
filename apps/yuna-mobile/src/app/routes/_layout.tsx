import "../../../global.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router/js-stack";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { OpenTaskSheet } from "@/app/components/organisms/task-form-sheet";
import { STACK_TRANSITION } from "@/app/shared/transitions";
import { useAppFonts } from "@/app/styles/fonts";
import { colors } from "@/app/styles/tokens";
import { usePhoneAlerts } from "@/queries/phone-alerts.queries";
import { useAccessStore } from "@/stores/access.store";

const queryClient = new QueryClient();

/** Sem chave, só existe a tela de acesso. */
export default function RootLayout() {
  const hasFonts = useAppFonts();
  const accessKey = useAccessStore((state) => state.accessKey);
  const load = useAccessStore((state) => state.load);
  const [isLoaded, setIsLoaded] = useState(false);
  usePhoneAlerts(accessKey);

  useEffect(() => {
    void load().then(() => setIsLoaded(true));
  }, [load]);

  if (!hasFonts || !isLoaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* Com ele a janela não encolhe quando o teclado abre: cada peça decide se o acompanha. */}
      <KeyboardProvider>
        <SafeAreaProvider>
          <QueryClientProvider client={queryClient}>
            <StatusBar style="light" />
            <Stack
              screenOptions={{
                headerShown: false,
                cardStyle: { backgroundColor: colors.bg },
                ...STACK_TRANSITION,
              }}
            >
              <Stack.Protected guard={accessKey !== null}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="milestones" />
                <Stack.Screen name="milestone/[milestoneId]" />
                <Stack.Screen name="day/[day]" />
                <Stack.Screen name="flow/[flowId]" />
                <Stack.Screen name="flow-step/[flowId]/[nodeId]" />
              </Stack.Protected>
              <Stack.Protected guard={accessKey === null}>
                <Stack.Screen name="access" />
              </Stack.Protected>
            </Stack>
            {accessKey === null ? null : <OpenTaskSheet />}
          </QueryClientProvider>
        </SafeAreaProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
