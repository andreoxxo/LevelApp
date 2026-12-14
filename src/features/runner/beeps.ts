import type { ClockView } from '@/engine/clock';

/** Un salto mayor que esto entre dos cuadros es una vuelta de segundo plano: no se pita. */
const MAX_FRAME_GAP_MS = 1_500;

export type BeepClock = {
  /** Identifica el intervalo: cambia con el paso y, en Death By, con cada minuto. */
  key: string;
  remainingMs: number | null;
  /** Lo que viene al terminar este intervalo es trabajo (o es la cuenta regresiva del bloque). */
  beforeWork: boolean;
};

/** Qué intervalo cuenta para los pitidos 3-2-1 (RF-62). Death By: cada minuto empieza un trabajo. */
export function beepClock(view: ClockView, stepIndex: number): BeepClock {
  const { step, next, deathBy } = view;
  if (step?.deathBy && deathBy) {
    return { key: `${stepIndex}:${deathBy.minute}`, remainingMs: deathBy.msToNextMinute, beforeWork: true };
  }
  return {
    key: String(stepIndex),
    remainingMs: view.stepRemainingMs,
    beforeWork: step?.kind === 'countdown' || next?.kind === 'work',
  };
}

/** Devuelve 3, 2 o 1 si ese segundo se cruzó entre el cuadro anterior y este. */
export function countdownBeep(prevRemainingMs: number | null, remainingMs: number | null, beforeWork: boolean): 1 | 2 | 3 | null {
  if (!beforeWork || prevRemainingMs === null || remainingMs === null) return null;
  if (prevRemainingMs - remainingMs > MAX_FRAME_GAP_MS || remainingMs >= prevRemainingMs) return null;
  for (const n of [3, 2, 1] as const) {
    if (prevRemainingMs > n * 1000 && remainingMs <= n * 1000) return n;
  }
  return null;
}
