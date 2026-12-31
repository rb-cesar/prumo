const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);
// A página da personagem vai junto do app, como um arquivo.
config.resolver.assetExts.push("html");

module.exports = withNativeWind(config, { input: "./global.css" });
