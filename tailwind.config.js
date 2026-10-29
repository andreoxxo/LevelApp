/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  // La app usa una paleta oscura fija; 'class' evita que NativeWind lance error en web
  // cuando el navegador cambia la clase de <html>.
  darkMode: 'class',
  theme: {
    extend: {},
  },
  plugins: [],
};
