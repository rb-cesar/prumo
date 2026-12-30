import { Tabs } from "expo-router/js-tabs";
import { useWindowDimensions } from "react-native";
import { TabBar } from "@/app/components/organisms/tab-bar";
import { tabsTransition } from "@/app/shared/transitions";

export default function TabsLayout() {
  const { width } = useWindowDimensions();

  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      // A tela escondida continua ligada: religar na hora da troca fazia o movimento começar aos saltos.
      detachInactiveScreens={false}
      // E as duas já montadas, para a primeira troca não engasgar montando a outra.
      screenOptions={{ headerShown: false, lazy: false, ...tabsTransition(width) }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="tasks" />
      <Tabs.Screen name="automations" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
