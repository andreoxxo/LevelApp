import type { ClockView } from '@/engine/clock';
import type { Step } from '@/engine/types';

import { clockDisplay, phaseOf, primaryAction } from '../display';

const step = (over: Partial<Step>): Step => ({
  id: 's',
  blockIndex: 1,
  partIndex: 0,
  kind: 'work',
  label: 'Trabajo 1/8',
  items: [],
  durationMs: 20_000,
  capGroupIds: [],
  untilCapEnd: false,
  cue: 'start',
  ...over,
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

describe('phaseOf', () => {
  it('pausa y fin mandan sobre el tipo de paso', () => {
    expect(phaseOf('paused', step({}))).toBe('paused');
    expect(phaseOf('finished', null)).toBe('finished');
  });
  it('trabajo, abierto, descanso, cuenta regresiva y transición', () => {
    expect(phaseOf('running', step({ kind: 'work' }))).toBe('work');
    expect(phaseOf('running', step({ kind: 'open' }))).toBe('work');
    expect(phaseOf('running', step({ kind: 'rest' }))).toBe('rest');
    expect(phaseOf('running', step({ kind: 'countdown' }))).toBe('countdown');
    expect(phaseOf('running', step({ kind: 'transition' }))).toBe('transition');
  });
});

describe('clockDisplay', () => {
  it('paso con duración: cuenta hacia atrás y progreso del intervalo', () => {
    const s = step({ durationMs: 20_000 });
    const d = clockDisplay(view({ step: s, stepElapsedMs: 5_000, stepRemainingMs: 15_000 }));
    expect(d).toMatchObject({ ms: 15_000, direction: 'down', progress: 0.25 });
  });
  it('paso hasta el fin del tope (AMRAP restante): cuenta hacia atrás con el progreso del tope', () => {
    const s = step({ durationMs: null, untilCapEnd: true, capGroupIds: ['c'] });
    const d = clockDisplay(view({ step: s, stepRemainingMs: 600_000, capRemainingMs: 600_000, capElapsedMs: 1_200_000 }));
    expect(d).toMatchObject({ ms: 600_000, direction: 'down' });
    expect(d.progress).toBeCloseTo(2 / 3);
    expect(d.capRemainingMs).toBeNull();
  });
  it('tramo abierto con tope: tiempo del tope hacia arriba y aparte lo que queda', () => {
    const s = step({ kind: 'open', durationMs: null, capGroupIds: ['c'] });
    const d = clockDisplay(view({ step: s, stepElapsedMs: 30_000, stepRemainingMs: 1_000_000, capElapsedMs: 800_000, capRemainingMs: 1_000_000 }));
    expect(d).toMatchObject({ ms: 800_000, direction: 'up', capRemainingMs: 1_000_000 });
    expect(d.progress).toBeCloseTo(0.8 / 1.8);
  });
  it('tramo de chipper con `remaining`: también cuenta hacia arriba con lo que queda aparte', () => {
    const s = step({ kind: 'open', durationMs: null, untilCapEnd: true, capGroupIds: ['c'] });
    const d = clockDisplay(view({ step: s, stepRemainingMs: 1_000_000, capElapsedMs: 800_000, capRemainingMs: 1_000_000 }));
    expect(d).toMatchObject({ ms: 800_000, direction: 'up', capRemainingMs: 1_000_000 });
  });
  it('paso abierto sin tope: transcurrido del paso, sin progreso', () => {
    const s = step({ kind: 'open', durationMs: null });
    expect(clockDisplay(view({ step: s, stepElapsedMs: 42_000 }))).toMatchObject({ ms: 42_000, direction: 'up', progress: null });
  });
});

describe('primaryAction', () => {
  it('no hay botón principal en pasos por tiempo', () => {
    expect(primaryAction(step({}), null, 'B')).toBeNull();
  });
  it('transición abierta: Empezar bloque X', () => {
    expect(primaryAction(step({ kind: 'transition', durationMs: null }), null, 'C')).toBe('Empezar bloque C');
  });
  it('tramos dentro del tope: Siguiente tramo, y Terminé en el último', () => {
    const t1 = step({ kind: 'open', durationMs: null, capGroupIds: ['c'], partIndex: 0 });
    const t2 = step({ kind: 'open', durationMs: null, capGroupIds: ['c'], partIndex: 0 });
    const amrap = step({ kind: 'work', durationMs: null, untilCapEnd: true, capGroupIds: ['c'], partIndex: 1 });
    expect(primaryAction(t1, t2, 'C')).toBe('Siguiente tramo');
    expect(primaryAction(t2, amrap, 'C')).toBe('Terminé');
  });
  it('AMRAP hasta el fin del tope no tiene botón principal', () => {
    expect(primaryAction(step({ durationMs: null, untilCapEnd: true, capGroupIds: ['c'] }), null, 'C')).toBeNull();
  });
  it('Death By: Fallé; abierto sin tope: Siguiente', () => {
    expect(primaryAction(step({ durationMs: null, deathBy: { everyMs: 60_000, startReps: 1, step: 1 } }), null, 'A')).toBe('Fallé');
    expect(primaryAction(step({ kind: 'open', durationMs: null }), null, 'A')).toBe('Siguiente');
  });
});
