import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#1b1a18",
        oxblood: "#8b1c2b",
        laurel: "#2f4f46",
        paper: "#f7f0df",
        vellum: "#e8dcc3",
      },
      fontFamily: {
        serif: ["var(--font-serif)", "Noto Serif TC", "Georgia", "serif"],
        mono: ["var(--font-mono)", "JetBrains Mono", "monospace"],
      },
      boxShadow: {
        paper: "0 18px 45px rgba(27, 26, 24, 0.12)",
      },
    },
  },
  plugins: [],
};

export default config;
