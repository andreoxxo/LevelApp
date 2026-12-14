import type { Phase } from './display';

/** Clases estáticas por fase (Tailwind necesita los nombres completos). Ver display.ts. */
export const PHASE_STYLES: Record<Phase, { word: string; text: string; bg: string; flash: string }> = {
  work: { word: 'TRABAJO', text: 'text-primate-in-progress', bg: 'bg-primate-in-progress', flash: 'bg-primate-in-progress/30' },
  rest: { word: 'DESCANSO', text: 'text-primate-info', bg: 'bg-primate-info', flash: 'bg-primate-info/30' },
  countdown: { word: 'PREPÁRATE', text: 'text-primate-warning', bg: 'bg-primate-warning', flash: 'bg-primate-warning/30' },
  transition: { word: 'ENTRE BLOQUES', text: 'text-primate-warning', bg: 'bg-primate-warning', flash: 'bg-primate-warning/30' },
  paused: { word: 'EN PAUSA', text: 'text-primate-scheduled', bg: 'bg-primate-scheduled', flash: 'bg-primate-scheduled/30' },
  finished: { word: 'TERMINADO', text: 'text-primate-success', bg: 'bg-primate-success', flash: 'bg-primate-success/30' },
};
