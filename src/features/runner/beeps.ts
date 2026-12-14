import type { Step } from '@/engine/types';

/** Un salto mayor que esto entre dos cuadros es una vuelta de segundo plano: no se pita. */
const MAX_FRAME_GAP_MS = 1_500;

/**
 * Pitidos 3-2-1 (RF-62): en la cuenta regresiva del bloque y en el paso que precede a un
 * intervalo de trabajo. Devuelve el número que se cruzó entre el cuadro anterior y este.
 */
export function countdownBeep(prevRemainingMs: number | null, remainingMs: number | null, step: Step | null, next: Step | null): 1 | 2 | 3 | null {
  if (prevRemainingMs === null || remainingMs === null || !step) return null;
  if (prevRemainingMs - remainingMs > MAX_FRAME_GAP_MS || remainingMs >= prevRemainingMs) return null;
  const beforeWork = step.kind === 'countdown' || (next !== null && next.kind === 'work');
  if (!beforeWork) return null;
  for (const n of [3, 2, 1] as const) {
    if (prevRemainingMs > n * 1000 && remainingMs <= n * 1000) return n;
  }
  return null;
}
