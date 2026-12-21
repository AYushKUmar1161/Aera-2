/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: "#2d6a4f", dark: "#1b4332", soft: "#e9f3ee", ink: "#111827" },
        sand: "#d4c5b0",
        sage: "#9ba896",
        cream: "#fafaf8",
        charcoal: "#2b2b28",
        // Owner dashboard (warm boutique)
        clay: { DEFAULT: "#b4643c", dark: "#8f4a29", soft: "#f6e7db" },
        linen: "#f6f1e8",
        forest: { DEFAULT: "#1f3d2f", light: "#2d6a4f" },
      },
      fontFamily: {
        serif: ["var(--font-serif)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
