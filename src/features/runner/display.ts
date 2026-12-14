import type { ClockState, ClockView } from '@/engine/clock';
import type { Step } from '@/engine/types';

/**
 * Fase visual de la pantalla. La marca no define colores de fase: trabajo = `in-progress`,
 * descanso = `info`, cuenta regresiva y transición = `warning`, pausa = `scheduled`,
 * fin = `success` (decisión anotada en docs/01 §8). Siempre acompañados de la palabra.
 */
export type Phase = 'work' | 'rest' | 'countdown' | 'transition' | 'paused' | 'finished';

export function phaseOf(status: ClockState['status'], step: Step | null): Phase {
  if (status === 'finished' || !step) return 'finished';
  if (status === 'paused') return 'paused';
  switch (step.kind) {
    case 'rest':
      return 'rest';
    case 'countdown':
      return 'countdown';
    case 'transition':
      return 'transition';
    default:
      return 'work';
  }
}

export type ClockDisplay = {
  /** Lo que muestra el cronómetro gigante. */
  ms: number;
  direction: 'up' | 'down';
  /** 0..1 para la barra; null si el paso no tiene fin conocido. */
  progress: number | null;
  /** «Quedan» del tope, cuando el cronómetro principal no lo muestra ya. */
  capRemainingMs: number | null;
};

/**
 * Qué cuenta el cronómetro (RF-61):
 * - paso con fin por tiempo → restante del paso, hacia atrás;
 * - AMRAP hasta el fin del tope → lo que queda del tope, hacia atrás;
 * - paso abierto dentro de un tope (For Time, chipper) → transcurrido del tope, y aparte lo que queda;
 * - paso abierto sin tope → transcurrido del paso.
 */
export function clockDisplay(view: ClockView): ClockDisplay {
  const step = view.step;
  const capTotal = view.capElapsedMs !== null && view.capRemainingMs !== null ? view.capElapsedMs + view.capRemainingMs : null;
  const capProgress = capTotal ? clamp(view.capElapsedMs! / capTotal) : null;

  if (step && step.durationMs !== null && view.stepRemainingMs !== null) {
    const remaining = view.stepRemainingMs;
    return {
      ms: remaining,
      direction: 'down',
      progress: clamp(1 - remaining / step.durationMs),
      capRemainingMs: view.capRemainingMs !== null && view.capRemainingMs > remaining ? view.capRemainingMs : null,
    };
  }
  // AMRAP en el tiempo restante: hacia atrás. Los tramos abiertos (chipper, For Time) cuentan hacia arriba.
  if (step?.untilCapEnd && step.kind !== 'open' && view.stepRemainingMs !== null) {
    return { ms: view.stepRemainingMs, direction: 'down', progress: capProgress, capRemainingMs: null };
  }
  if (view.capElapsedMs !== null) {
    return { ms: view.capElapsedMs, direction: 'up', progress: capProgress, capRemainingMs: view.capRemainingMs };
  }
  return { ms: view.stepElapsedMs, direction: 'up', progress: null, capRemainingMs: null };
}

/** Texto del botón principal, o null si el paso termina solo (RF-63, RF-62a). */
export function primaryAction(step: Step | null, next: Step | null, nextBlockLetter: string): string | null {
  if (!step || step.durationMs !== null) return null;
  if (step.kind === 'transition') return `Empezar bloque ${nextBlockLetter}`;
  if (step.deathBy) return 'Fallé';
  if (step.untilCapEnd && step.kind !== 'open') return null;
  if (step.capGroupIds.length > 0) {
    const sameTramos = next !== null && next.kind === 'open' && next.blockIndex === step.blockIndex && next.partIndex === step.partIndex;
    return sameTramos ? 'Siguiente tramo' : 'Terminé';
  }
  return 'Siguiente';
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));
