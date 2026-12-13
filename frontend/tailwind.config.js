/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        poppins: ["Poppins", "sans-serif"],
        inter: ["Inter", "sans-serif"],
      },
      colors: {
        navy: "#172d4b",
        brand: "#315e91",
        slateBg: "#f3f6fa",
      },
    },
  },
  plugins: [],
};
