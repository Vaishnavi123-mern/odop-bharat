/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#070B14",
        panel: "#0F172A",
        saffron: "#F59E0B",
        heritage: "#10B981",
      },
    },
  },
  plugins: [],
};
