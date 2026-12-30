const { colors } = require("./src/app/styles/tokens.ts");

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors,
      fontFamily: {
        // Os nomes não podem ser os de peso do Tailwind (`bold`, `medium`): o peso junto da fonte faz
        // o Android trocar pela fonte do sistema.
        manrope: ["Manrope_400Regular"],
        "manrope-semibold": ["Manrope_600SemiBold"],
        "manrope-bold": ["Manrope_700Bold"],
        sora: ["Sora_700Bold"],
        "sora-semibold": ["Sora_600SemiBold"],
      },
    },
  },
};
