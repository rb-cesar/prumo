import type { BottomTabBarProps } from "expo-router/js-tabs";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "@/app/components/atoms/icon";

const TABS: Record<string, { icon: IconName; label: string }> = {
  index: { icon: "message-circle", label: "Yuna" },
  tasks: { icon: "check-square", label: "Tarefas" },
  milestones: { icon: "flag", label: "Milestones" },
};

/** O menu de baixo: só ícones. */
export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View className="bg-bg px-3" style={{ paddingBottom: bottom + 12 }}>
      <View className="flex-row gap-1 rounded-full border border-line bg-surface p-1">
        {state.routes.map((route, index) => {
          const tab = TABS[route.name];
          if (tab === undefined) return null;
          const isActive = state.index === index;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: isActive }}
              onPress={() => navigateToTab(route.key)}
              className={`h-11 flex-1 items-center justify-center rounded-full ${isActive ? "bg-accent-soft" : ""}`}
            >
              <Icon name={tab.icon} size={22} color={isActive ? "accent" : "muted"} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
