import { ActivityIndicator, Pressable, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/app/components/atoms/button";
import { Icon, type IconName } from "@/app/components/atoms/icon";
import { Text } from "@/app/components/atoms/text";
import { Touchable } from "@/app/components/atoms/touchable";
import type { ScreenStatus } from "@/app/shared/screen-status";
import { colors } from "@/app/styles/tokens";

/* A moldura das telas: `Screen.Header`, `Screen.Body` e o que ficar embaixo. */

function ScreenRoot({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-bg">
      {children}
    </SafeAreaView>
  );
}

type HeaderProps = {
  title: string;
  subtitle?: string | null;
  onBack?: () => void;
  /** Para mudar o que o título nomeia. */
  onTitlePress?: () => void;
  /** O ícone antes do título. */
  leading?: React.ReactNode;
  /** Cabeçalho de dentro de um item, com o título menor. */
  isCompact?: boolean;
  children?: React.ReactNode;
};

function Header(props: HeaderProps) {
  const { title, subtitle, onBack, onTitlePress, leading, isCompact, children } = props;
  return (
    <View className="flex-row items-center gap-3 px-4 pb-1.5 pt-3">
      {onBack === undefined ? null : (
        <IconButton icon="arrow-left" label="Voltar" onPress={onBack} />
      )}
      {leading}
      <Pressable className="flex-1" disabled={!onTitlePress} onPress={onTitlePress}>
        <Text variant={isCompact ? "header" : "title"} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? <Text variant="muted">{subtitle}</Text> : null}
      </Pressable>
      {children}
    </View>
  );
}

type IconButtonProps = {
  icon: IconName;
  label: string;
  onPress: () => void;
  color?: "ink" | "muted";
};

function IconButton(props: IconButtonProps) {
  return (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      onPress={props.onPress}
      className="h-11 w-11 items-center justify-center rounded-full"
    >
      <Icon name={props.icon} color={props.color ?? "ink"} />
    </Touchable>
  );
}

const BODY = { gap: 8, paddingHorizontal: 16, paddingVertical: 8 };
/** A folga entre o campo em que se escreve e o teclado. */
const ABOVE_KEYBOARD = 16;

/** Rola sozinho até o campo em que se escreve, se o teclado o cobriria. */
function Body({ children }: { children: React.ReactNode }) {
  return (
    <KeyboardAwareScrollView
      style={{ flex: 1 }}
      contentContainerStyle={BODY}
      bottomOffset={ABOVE_KEYBOARD}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </KeyboardAwareScrollView>
  );
}

function Status({ status, onRetry }: { status: ScreenStatus; onRetry: () => void }) {
  if (status === "loading") return <ActivityIndicator color={colors.accent} />;
  if (status === "ready") return null;
  return (
    <View className="gap-2">
      <Text variant="danger">Não foi possível carregar. Confira a internet.</Text>
      <Button variant="secondary" label="Tentar de novo" onPress={onRetry} />
    </View>
  );
}

export const Screen = Object.assign(ScreenRoot, { Header, IconButton, Body, Status });
