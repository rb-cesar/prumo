import { Tabs } from "expo-router/js-tabs";
import { Easing, useWindowDimensions } from "react-native";
import { TabBar } from "@/app/components/organisms/tab-bar";
import { TAB_SLIDE_IN_MS } from "@/app/styles/motion";

/** As telas deslizam lado a lado, no mesmo tempo do marcador do menu. */
export default function TabsLayout() {
  const { width } = useWindowDimensions();

  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        // As duas telas já montadas: a primeira troca não engasga montando a outra.
        lazy: false,
        animation: "shift",
        transitionSpec: {
          animation: "timing",
          config: { duration: TAB_SLIDE_IN_MS, easing: Easing.inOut(Easing.sin) },
        },
        sceneStyleInterpolator: ({ current }) => ({
          sceneStyle: {
            transform: [
              {
                translateX: current.progress.interpolate({
                  inputRange: [-1, 0, 1],
                  outputRange: [-width, 0, width],
                }),
              },
            ],
          },
        }),
      }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="tasks" />
    </Tabs>
  );
}
