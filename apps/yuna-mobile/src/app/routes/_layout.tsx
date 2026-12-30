import "../../../global.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useAppFonts } from "@/app/styles/fonts";
import { colors } from "@/app/styles/tokens";
import { useAccessStore } from "@/stores/access.store";

const queryClient = new QueryClient();

/** Sem chave, só existe a tela de acesso. */
export default function RootLayout() {
  const hasFonts = useAppFonts();
  const accessKey = useAccessStore((state) => state.accessKey);
  const load = useAccessStore((state) => state.load);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    void load().then(() => setIsLoaded(true));
  }, [load]);

  if (!hasFonts || !isLoaded) return null;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
            animation: "slide_from_right",
          }}
        >
          <Stack.Protected guard={accessKey !== null}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="milestones" />
            <Stack.Screen name="task/[taskId]" />
            <Stack.Screen name="milestone/[milestoneId]" />
          </Stack.Protected>
          <Stack.Protected guard={accessKey === null}>
            <Stack.Screen name="access" />
          </Stack.Protected>
        </Stack>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
