const { colors } = require("./src/app/styles/tokens.ts");

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors,
      fontFamily: {
        body: ["Manrope_400Regular"],
        medium: ["Manrope_600SemiBold"],
        bold: ["Manrope_700Bold"],
        display: ["Sora_700Bold"],
        heading: ["Sora_600SemiBold"],
      },
    },
  },
};
