import type { Step } from '@/engine/types';

import type { ClockView } from '@/engine/clock';

import { beepClock, countdownBeep } from '../beeps';

const step = (kind: Step['kind'], durationMs: number | null = 10_000): Step => ({
  id: kind,
  blockIndex: 0,
  partIndex: 0,
  kind,
  label: kind,
  items: [],
  durationMs,
  capGroupIds: [],
  untilCapEnd: false,
  cue: 'none',
});

const view = (over: Partial<ClockView>): ClockView => ({
  step: null,
  next: null,
  totalElapsedMs: 0,
  stepElapsedMs: 0,
  stepRemainingMs: null,
  capRemainingMs: null,
  capElapsedMs: null,
  deathBy: null,
  ...over,
});

describe('beepClock', () => {
  it('paso por tiempo: su restante, y antes de trabajo si el siguiente es trabajo', () => {
    const c = beepClock(view({ step: step('rest'), next: step('work'), stepRemainingMs: 2_500 }), 4);
    expect(c).toEqual({ key: '4', remainingMs: 2_500, beforeWork: true });
  });
  it('Death By: cada minuto es un intervalo de trabajo con su propia clave', () => {
    const s = { ...step('work', null), deathBy: { everyMs: 60_000, startReps: 1, step: 1 } };
    const c = beepClock(view({ step: s, deathBy: { minute: 2, reps: 3, msToNextMinute: 2_500 } }), 7);
    expect(c).toEqual({ key: '7:2', remainingMs: 2_500, beforeWork: true });
  });
});

describe('countdownBeep', () => {
  it('pita 3, 2, 1 en el descanso antes de un trabajo', () => {
    expect(countdownBeep(3_100, 2_950, true)).toBe(3);
    expect(countdownBeep(2_050, 1_980, true)).toBe(2);
    expect(countdownBeep(1_010, 990, true)).toBe(1);
  });
  it('no pita si no cruza un segundo', () => {
    expect(countdownBeep(2_900, 2_700, true)).toBeNull();
  });
  it('pita en la cuenta regresiva del bloque', () => {
    expect(beepClock(view({ step: step('countdown'), next: step('open', null), stepRemainingMs: 1 }), 0).beforeWork).toBe(true);
  });
  it('no pita antes de un descanso', () => {
    expect(beepClock(view({ step: step('work'), next: step('rest'), stepRemainingMs: 1 }), 0).beforeWork).toBe(false);
    expect(countdownBeep(3_050, 2_990, false)).toBeNull();
  });
  it('no pita si el salto es grande (volvió de segundo plano)', () => {
    expect(countdownBeep(9_000, 2_500, true)).toBeNull();
  });
  it('no pita sin restante previo', () => {
    expect(countdownBeep(null, 2_500, true)).toBeNull();
  });
});
