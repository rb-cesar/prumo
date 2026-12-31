/* Ela na tela: a página da personagem, comandada pelo Orchestrator. */

import { Asset } from "expo-asset";
import { useEffect, useRef, useState } from "react";
import { WebView } from "react-native-webview";
import { Orchestrator, type Situation } from "../orchestrator.ts";
import { type Crop, type Page, WebViewCharacter } from "./webview-character.ts";

const CROPS = {
  bust: [0, 420, 1150, 1300],
  full: [0, 0, 1520, 2048],
} as const satisfies Record<string, Crop>;

type Props = {
  crop: keyof typeof CROPS;
  situation: Situation;
  /** Fora da vista: para de desenhar. */
  isPaused: boolean;
};

/** O endereço da página no aparelho; `null` enquanto não chega. */
function useCharacterPage(): string | null {
  const [uri, setUri] = useState<string | null>(null);
  useEffect(() => {
    void Asset.fromModule(require("./character.html"))
      .downloadAsync()
      .then((asset) => setUri(asset.localUri))
      .catch((error) => console.error(error));
  }, []);
  return uri;
}

export function Yuna({ crop, situation, isPaused }: Props) {
  const uri = useCharacterPage();
  const page = useRef<Page>(null);
  const [isReady, setIsReady] = useState(false);
  const [character] = useState(() => new WebViewCharacter(() => page.current));
  const [orchestrator] = useState(() => new Orchestrator(character));

  useEffect(() => () => orchestrator.stop(), [orchestrator]);
  useEffect(() => {
    if (isReady) orchestrator.update(situation);
  }, [isReady, orchestrator, situation]);
  useEffect(() => {
    if (isReady) character.view(CROPS[crop]);
  }, [isReady, character, crop]);
  useEffect(() => {
    if (isReady) character.pause(isPaused);
  }, [isReady, character, isPaused]);

  if (uri === null) return null;
  return (
    <WebView<object>
      ref={page}
      source={{ uri }}
      originWhitelist={["*"]}
      allowFileAccess
      // A página avisa quando pode receber comandos.
      onMessage={() => setIsReady(true)}
      scrollEnabled={false}
      overScrollMode="never"
      style={{ backgroundColor: "transparent" }}
    />
  );
}
