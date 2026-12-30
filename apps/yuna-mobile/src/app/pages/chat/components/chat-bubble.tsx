import { View } from "react-native";
import { Avatar } from "@/app/components/atoms/avatar";

/*
 * O balão do canvas: a ponta fina fica do lado de quem falou. `ChatBubble.Mine` é o da pessoa e
 * `ChatBubble.Yuna`, o dela.
 */

function Mine({ children }: { children: React.ReactNode }) {
  return (
    <View className="max-w-[82%] self-end rounded-2xl rounded-br-[4px] bg-mine px-3 py-2">
      {children}
    </View>
  );
}

function Yuna({ children }: { children: React.ReactNode }) {
  return (
    <View className="flex-row items-end gap-2">
      <Avatar />
      <View className="max-w-[82%] rounded-2xl rounded-bl-[4px] border border-line bg-surface px-3 py-2">
        {children}
      </View>
    </View>
  );
}

export const ChatBubble = { Mine, Yuna };
