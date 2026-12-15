import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        safi: {
          orange: "#F87012",
          orangeHover: "#D95E0A",
          orangeLight: "#FFF3EA",
          orangeDark: "#B54A05",
          navy: "#131D31",
          navyDeep: "#0B1322",
          gray: "#F4F5F7",
          muted: "#5B6475",
          line: "#E4E7EC",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        display: ["var(--font-montserrat)", "var(--font-inter)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
