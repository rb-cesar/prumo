/* A personagem de verdade: cada comando vira uma chamada à ponte, dentro da página. */

import type { WebView } from "react-native-webview";
import type { Character } from "../orchestrator.ts";
import { type Look, REACTIONS } from "../reactions.ts";

/** O pedaço do modelo que aparece: centro, topo, largura e altura. */
export type Crop = readonly [x: number, top: number, width: number, height: number];

/** Para onde olhar, de -1 a 1: da esquerda para a direita e de baixo para cima. */
export type Point = readonly [x: number, y: number];

/** O WebView 14.0.1 só aceita as próprias props quando o parâmetro de tipo é `object`. */
export type Page = WebView<object>;

export class WebViewCharacter implements Character {
  private readonly page: () => Page | null;

  constructor(page: () => Page | null) {
    this.page = page;
  }

  react(reaction: keyof typeof REACTIONS): void {
    const { when, ...look }: Look = REACTIONS[reaction];
    this.call("react", look);
  }

  follow(typedLength: number): void {
    this.call("follow", typedLength);
  }

  talk(isTalking: boolean): void {
    this.call("talk", isTalking);
  }

  look(point: Point | null): void {
    this.call("look", point);
  }

  view(crop: Crop): void {
    this.call("view", crop);
  }

  pause(isPaused: boolean): void {
    this.call("pause", isPaused);
  }

  private call(command: string, argument: unknown): void {
    this.page()?.injectJavaScript(
      `window.yunaBridge.${command}(${JSON.stringify(argument)});true;`,
    );
  }
}
