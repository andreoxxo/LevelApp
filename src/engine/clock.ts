import type { Cue, Step, Timeline } from './types';

/**
 * Reloj basado en marcas de tiempo (docs/02 §4.2). Nunca acumula ticks: todo se deriva de
 * `now` (que pasa quien llama) menos el inicio y las pausas. Los tiempos internos son
 * «efectivos»: milisegundos desde Iniciar sin contar las pausas.
 * El estado es JSON plano para persistirlo y sobrevivir a una recarga (RNF-08).
 */

export type StepEndReason = 'time' | 'cap' | 'done' | 'skipped';

export type StepLog = { stepId: string; startedAt: number; endedAt: number; reason: StepEndReason };

export type ClockState = {
  status: 'running' | 'paused' | 'finished';
  /** `now` al pulsar Iniciar. */
  startedAt: number;
  pausedTotalMs: number;
  pausedAt: number | null;
  /** Índice del paso actual; igual a `steps.length` al terminar. */
  stepIndex: number;
  /** Tiempo efectivo en que empezó el paso actual. */
  stepStartedAt: number;
  /** Tiempo efectivo en que arrancó cada tope. */
  capStartedAt: Record<string, number>;
  log: StepLog[];
};

export type ClockEvent = {
  state: ClockState;
  /** Pasos en los que se entró (puede ser más de uno al volver de segundo plano). */
  entered: Step[];
  /** Solo el último aviso: no se repiten pitidos de pasos que ya pasaron. */
  cue: Cue | 'finish' | null;
};

export function effectiveNow(state: ClockState, now: number): number {
  const pausedNow = state.pausedAt !== null ? now - state.pausedAt : 0;
  return now - state.startedAt - state.pausedTotalMs - pausedNow;
}

export function start(timeline: Timeline, now: number): ClockEvent {
  const initial: ClockState = {
    status: 'running',
    startedAt: now,
    pausedTotalMs: 0,
    pausedAt: null,
    stepIndex: 0,
    stepStartedAt: 0,
    capStartedAt: {},
    log: [],
  };
  if (timeline.steps.length === 0) return { state: { ...initial, status: 'finished' }, entered: [], cue: 'finish' };
  const state = enter(timeline, initial, 0, 0);
  return { state, entered: [timeline.steps[0]!], cue: timeline.steps[0]!.cue };
}

/** Avanza todos los pasos vencidos hasta `now`. Llamar en cada cuadro y al volver a primer plano. */
export function tick(timeline: Timeline, state: ClockState, now: number): ClockEvent {
  if (state.status !== 'running') return { state, entered: [], cue: null };
  const at = effectiveNow(state, now);
  let current = state;
  const entered: Step[] = [];

  for (;;) {
    const step = timeline.steps[current.stepIndex];
    if (!step) break;
    const end = stepEnd(timeline, current, step);
    if (end.at > at) break;
    const next = end.capGroupId ? afterCapGroup(timeline, current.stepIndex, end.capGroupId) : current.stepIndex + 1;
    current = finishStep(timeline, current, end.at, end.capGroupId ? 'cap' : 'time', next);
    const nextStep = timeline.steps[current.stepIndex];
    if (nextStep) entered.push(nextStep);
  }

  if (current === state) return { state, entered: [], cue: null };
  const cue = current.status === 'finished' ? 'finish' : (entered.at(-1)?.cue ?? null);
  return { state: current, entered, cue };
}

/** Terminé / Siguiente / Empezar bloque X: cierra el paso actual en `now`. */
export function done(timeline: Timeline, state: ClockState, now: number): ClockEvent {
  const synced = tick(timeline, state, now);
  if (synced.state.status !== 'running') return synced;
  const current = synced.state;
  const at = effectiveNow(current, now);
  const next = finishStep(timeline, current, at, 'done', current.stepIndex + 1);
  return withCue(timeline, next, [...synced.entered]);
}

/** Saltar al siguiente bloque (RF-65): va a su cuenta regresiva, sin pasar por la transición. */
export function skipBlock(timeline: Timeline, state: ClockState, now: number): ClockEvent {
  const synced = tick(timeline, state, now);
  if (synced.state.status === 'finished') return synced;
  const current = synced.state;
  const blockIndex = timeline.steps[current.stepIndex]?.blockIndex ?? Infinity;
  let target = timeline.steps.findIndex((s, i) => i > current.stepIndex && s.blockIndex > blockIndex && s.kind === 'countdown');
  if (target === -1) target = timeline.steps.length;
  const at = effectiveNow(current, now);
  const next = finishStep(timeline, current, at, 'skipped', target);
  return withCue(timeline, next, [...synced.entered]);
}

export function pause(state: ClockState, now: number): ClockState {
  if (state.status !== 'running') return state;
  return { ...state, status: 'paused', pausedAt: now };
}

export function resume(state: ClockState, now: number): ClockState {
  if (state.status !== 'paused' || state.pausedAt === null) return state;
  return { ...state, status: 'running', pausedTotalMs: state.pausedTotalMs + (now - state.pausedAt), pausedAt: null };
}

export type ClockView = {
  step: Step | null;
  next: Step | null;
  /** Tiempo efectivo total desde Iniciar. */
  totalElapsedMs: number;
  stepElapsedMs: number;
  /** null si el paso no tiene fin por tiempo (abierto y sin tope). */
  stepRemainingMs: number | null;
  /** Tiempo restante del tope más cercano que contiene el paso, si lo hay. */
  capRemainingMs: number | null;
  /** Tiempo efectivo transcurrido desde que arrancó ese tope (para «tiempo final» en For Time). */
  capElapsedMs: number | null;
  /** Death By: minuto en curso (0 = primero) y reps que tocan. */
  deathBy: { minute: number; reps: number; msToNextMinute: number } | null;
};

/** Lo que la pantalla muestra en `now`. Llamar después de `tick` con el mismo `now`. */
export function view(timeline: Timeline, state: ClockState, now: number): ClockView {
  const at = state.status === 'finished' ? (state.log.at(-1)?.endedAt ?? 0) : effectiveNow(state, now);
  const step = timeline.steps[state.stepIndex] ?? null;
  const next = timeline.steps[state.stepIndex + 1] ?? null;
  if (!step) {
    return { step, next, totalElapsedMs: at, stepElapsedMs: 0, stepRemainingMs: null, capRemainingMs: null, capElapsedMs: null, deathBy: null };
  }
  const stepElapsedMs = at - state.stepStartedAt;
  const end = stepEnd(timeline, state, step);
  const cap = nearestCap(timeline, state, step);
  const deathBy = step.deathBy
    ? {
        minute: Math.floor(stepElapsedMs / step.deathBy.everyMs),
        reps: step.deathBy.startReps + step.deathBy.step * Math.floor(stepElapsedMs / step.deathBy.everyMs),
        msToNextMinute: step.deathBy.everyMs - (stepElapsedMs % step.deathBy.everyMs),
      }
    : null;
  return {
    step,
    next,
    totalElapsedMs: at,
    stepElapsedMs,
    stepRemainingMs: Number.isFinite(end.at) ? Math.max(0, end.at - at) : null,
    capRemainingMs: cap ? Math.max(0, cap.endsAt - at) : null,
    capElapsedMs: cap ? at - cap.startedAt : null,
    deathBy,
  };
}

/* ---------- Internos ---------- */

function enter(timeline: Timeline, state: ClockState, index: number, at: number): ClockState {
  const step = timeline.steps[index];
  if (!step) return { ...state, status: 'finished', stepIndex: timeline.steps.length, stepStartedAt: at };
  const capStartedAt = { ...state.capStartedAt };
  for (const group of step.capGroupIds) if (capStartedAt[group] === undefined) capStartedAt[group] = at;
  return { ...state, stepIndex: index, stepStartedAt: at, capStartedAt };
}

/** Cierra el paso actual en `at`, registra los pasos saltados y entra en `nextIndex`. */
function finishStep(timeline: Timeline, state: ClockState, at: number, reason: StepEndReason, nextIndex: number): ClockState {
  const step = timeline.steps[state.stepIndex]!;
  const log: StepLog[] = [...state.log, { stepId: step.id, startedAt: state.stepStartedAt, endedAt: at, reason }];
  const skippedReason: StepEndReason = reason === 'cap' ? 'cap' : 'skipped';
  for (let i = state.stepIndex + 1; i < nextIndex && i < timeline.steps.length; i++) {
    log.push({ stepId: timeline.steps[i]!.id, startedAt: at, endedAt: at, reason: skippedReason });
  }
  return enter(timeline, { ...state, log }, nextIndex, at);
}

function stepEnd(timeline: Timeline, state: ClockState, step: Step): { at: number; capGroupId: string | null } {
  let at = step.durationMs !== null ? state.stepStartedAt + step.durationMs : Infinity;
  let capGroupId: string | null = null;
  for (const group of step.capGroupIds) {
    const capStart = state.capStartedAt[group];
    const capMs = timeline.caps[group];
    if (capStart === undefined || capMs === undefined) continue;
    if (capStart + capMs <= at) {
      at = capStart + capMs;
      capGroupId = group;
    }
  }
  return { at, capGroupId };
}

function nearestCap(timeline: Timeline, state: ClockState, step: Step) {
  let best: { startedAt: number; endsAt: number } | null = null;
  for (const group of step.capGroupIds) {
    const startedAt = state.capStartedAt[group];
    const capMs = timeline.caps[group];
    if (startedAt === undefined || capMs === undefined) continue;
    if (!best || startedAt + capMs < best.endsAt) best = { startedAt, endsAt: startedAt + capMs };
  }
  return best;
}

/** Primer paso después de `index` que ya no pertenece al tope vencido. */
function afterCapGroup(timeline: Timeline, index: number, group: string): number {
  let i = index + 1;
  while (i < timeline.steps.length && timeline.steps[i]!.capGroupIds.includes(group)) i++;
  return i;
}

function withCue(timeline: Timeline, state: ClockState, entered: Step[]): ClockEvent {
  const step = timeline.steps[state.stepIndex];
  if (step) entered.push(step);
  return { state, entered, cue: state.status === 'finished' ? 'finish' : (step?.cue ?? null) };
}
