import { Image } from "react-native";

const FACE = require("yuna-character/face.png");

/** O rosto dela, ao lado do que ela diz; `isLarge` é o da primeira tela. */
export function Avatar({ isLarge }: { isLarge?: boolean }) {
  const size = isLarge ? 96 : 32;
  return (
    <Image
      source={FACE}
      // Pelo `style`: a imagem traz o próprio tamanho, que passaria por cima das classes.
      style={{ width: size, height: size }}
      className="rounded-full border border-line bg-surface"
    />
  );
}
