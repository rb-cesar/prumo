/*
 * Monta a página que o app abre: a personagem publicada (modelo, player do Iki e a tela de controles),
 * sem a tela de controles e com a ponte que recebe os comandos. Corrige dois pontos do player que só
 * aparecem no celular e deixa de fora os quadros dela virando o corpo.
 *
 * Uso: node scripts/build-character.mjs <pagina-da-yuna.html>
 */

import { readFileSync, writeFileSync } from "node:fs";

const source = process.argv[2];
if (!source) throw new Error("Falta o caminho da página da personagem.");

const page = readFileSync(source, "utf8");
const bridge = readFileSync(new URL("../src/native/bridge.js", import.meta.url), "utf8");

const style = `<style>
:root{color-scheme:normal}
aside{display:none!important}
html,body,main{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:transparent!important}
main{flex:1}
canvas{position:absolute;inset:0;width:100%;height:100%}
</style>`;

/* Só no celular: no computador nenhum dos dois aparece. */
const FIXES = [
  // Na placa do celular, `mediump` tem 16 bits: numa textura grande, o cabelo tremia ao se mexer.
  ["precision mediump float;", "precision highp float;"],
  // Com telas de densidade quebrada, a página e o player discordavam do tamanho e recriavam o desenho a
  // cada quadro.
  [
    "r=Math.round(K.clientWidth*t),s=Math.round(K.clientHeight*t)",
    "r=Math.floor(K.clientWidth*t),s=Math.floor(K.clientHeight*t)",
  ],
];

/*
 * Os 40 desenhos inteiros dela virando: nenhuma reação do app usa, e ocupavam ~230 MB da memória
 * de vídeo do celular.
 */
function withoutTurnFrames(text) {
  const [, open, json] = /(<script type="application\/json" id="modelo">)([\s\S]*?)<\/script>/.exec(
    text,
  );
  const model = JSON.parse(json);
  const isTurn = (binding) => binding.parameter.startsWith("ParamQuadro");

  // O corpo fica sempre à vista; os quadros saem.
  const parts = model.parts.filter(
    (part) => !part.bindings?.some((binding) => /^ParamQuadro[DE]/.test(binding.parameter)),
  );
  const used = [...new Set(parts.flatMap((part) => (part.texture ? [part.texture.index] : [])))];
  model.parts = parts.map((part) => ({
    ...part,
    bindings: part.bindings?.filter((binding) => !isTurn(binding)),
    texture: part.texture && { ...part.texture, index: used.indexOf(part.texture.index) },
  }));
  model.textures = used.map((index) => model.textures[index]);

  return text.replace(`${open}${json}`, () => `${open}${JSON.stringify(model)}`);
}

const fixed = FIXES.reduce((text, [from, to]) => {
  if (!text.includes(from)) throw new Error(`O player mudou, falta corrigir: ${from}`);
  return text.replaceAll(from, to);
}, withoutTurnFrames(page));

const headEnd = fixed.indexOf("</head>");
if (headEnd < 0 || !fixed.includes("window.yuna")) throw new Error("Esta não é a página da Yuna.");

const built = `${fixed.slice(0, headEnd)}${style}\n<script>\n${bridge}</script>\n${fixed.slice(headEnd)}`;
writeFileSync(new URL("../src/native/character.html", import.meta.url), built);
console.log(`character.html: ${(built.length / 1e6).toFixed(1)} MB`);
