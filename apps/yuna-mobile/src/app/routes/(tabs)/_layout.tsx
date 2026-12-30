import { Tabs } from "expo-router/js-tabs";
import { TabBar } from "@/app/components/organisms/tab-bar";

export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="tasks" />
      <Tabs.Screen name="milestones" />
    </Tabs>
  );
}
