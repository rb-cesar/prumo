import Svg, { Path } from "react-native-svg";
import { colors } from "@/app/styles/tokens";

type Props = { path: string; color?: string; size?: number; strokeWidth?: number };

/** Um ícone de traço desenhado como no canvas. */
export function Glyph({ path, color = colors.ink, size = 20, strokeWidth = 1.8 }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d={path}
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
