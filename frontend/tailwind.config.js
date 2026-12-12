/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#f0f5fa',
          100: '#e1ecf6',
          200: '#c3d8ed',
          300: '#94bde0',
          400: '#5e9dcf',
          500: '#3980be',
          600: '#2865a2',
          700: '#225184',
          800: '#1e446d',
          900: '#0f2744',
          950: '#0a192f',
        }
      }
    },
  },
  plugins: [],
}
