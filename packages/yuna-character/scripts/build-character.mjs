/*
 * Monta a página que o app abre: a personagem publicada (modelo, player do Iki e a tela de controles),
 * sem a tela de controles e com a ponte que recebe os comandos.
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

const headEnd = page.indexOf("</head>");
if (headEnd < 0 || !page.includes("window.yuna")) throw new Error("Esta não é a página da Yuna.");

const built = `${page.slice(0, headEnd)}${style}\n<script>\n${bridge}</script>\n${page.slice(headEnd)}`;
writeFileSync(new URL("../src/native/character.html", import.meta.url), built);
console.log(`character.html: ${(built.length / 1e6).toFixed(1)} MB`);
