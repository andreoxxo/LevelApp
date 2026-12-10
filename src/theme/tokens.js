/**
 * Tokens de marca PRIMATE — fuente única para Tailwind (tailwind.config.js) y para las props
 * de React Native que no aceptan clases (ActivityIndicator, placeholderTextColor, Stack).
 *
 * Origen: kit «PRIMATE Claude Handoff v1.0» (design-tokens.css). Guidelines:
 * https://claude.ai/artifact/3cH5QFgMWjMbQrmba9Ft3c
 *
 * CommonJS a propósito: tailwind.config.js lo carga con require().
 */
const colors = {
  yellow: '#FFD400', // CTA principal, timer activo, selección, foco, progreso
  'yellow-hover': '#E6C000',
  'on-yellow': '#0A0A0A', // texto sobre amarillo; nunca blanco
  bg: '#0A0A0A',
  surface: '#141414', // cards y paneles
  raised: '#1E1E1E', // modales, inputs elevados, chips sin seleccionar
  border: '#2A2A2A', // bordes de cards y divisores
  'border-strong': '#555555', // borde del botón secundario
  'border-input': '#3A3A3A', // borde de inputs (1.6:1, pendiente con diseño)
  text: '#F5F5F5',
  secondary: '#A3A3A3', // texto secundario y metadata
  muted: '#737373', // solo placeholders: no llega a 4.5:1
  white: '#FFFFFF',

  // Estados y eventos: semánticos, siempre con texto o ícono.
  success: '#22C55E',
  error: '#EF4444',
  warning: '#F59E0B',
  info: '#3B82F6',
  scheduled: '#64748B',
  'in-progress': '#FFD400',

  // Tipos de WOD: siempre con el nombre escrito.
  'wod-for-time': '#FFD400',
  'wod-amrap': '#3B82F6',
  'wod-emom': '#A855F7',
  'wod-tabata': '#F97316',
  'wod-strength': '#A3A3A3',
  'wod-chipper': '#06B6D4',
  'wod-benchmark': '#EF4444',
};

const fonts = {
  display: ['"Exo 2"', 'system-ui', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
  sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
};

const radius = {
  chip: '8px',
  control: '12px', // botones e inputs
  card: '16px',
  sheet: '24px', // modales
  icon: '28px',
};

module.exports = { colors, fonts, radius };
