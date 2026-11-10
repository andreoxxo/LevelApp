/** @jest-environment node */
import { loadFixtureWod, seed } from '@/test-utils/fixtures';
import type { WodDoc } from '@/types/wod';

import { done, pause, resume, skipBlock, start, tick, view, type ClockState } from '../clock';
import { compile } from '../compile';
import type { Timeline } from '../types';

const T0 = 1_700_000_000_000;
const SEC = 1000;
const MIN = 60 * SEC;

const timeline = compile(loadFixtureWod(), 'fit', 'm', seed.exercises);
const indexOf = (id: string) => timeline.steps.findIndex((s) => s.id === id);
const current = (state: ClockState, t: Timeline = timeline) => t.steps[state.stepIndex];

/** Lleva el reloj hasta la cuenta regresiva de un bloque pulsando Siguiente en los pasos abiertos. */
function runTo(stepId: string, t: Timeline = timeline) {
  let { state } = start(t, T0);
  let now = T0;
  while (current(state, t)?.id !== stepId) {
    const step = current(state, t)!;
    if (step.durationMs !== null) {
      now = T0 + state.pausedTotalMs + state.stepStartedAt + step.durationMs;
      state = tick(t, state, now).state;
    } else {
      now += 30 * SEC;
      state = done(t, state, now).state;
    }
  }
  return { state, now };
}

describe('clock — inicio y pasos abiertos', () => {
  it('Iniciar entra en la cuenta regresiva del bloque A con aviso de cambio', () => {
    const event = start(timeline, T0);
    expect(current(event.state)!.label).toBe('Bloque A · Movilidad articular');
    expect(event.cue).toBe('change');
    expect(view(timeline, event.state, T0 + 3 * SEC).stepRemainingMs).toBe(7 * SEC);
  });

  it('tras 10 s pasa a la movilidad, que espera indefinidamente a Siguiente', () => {
    const { state } = start(timeline, T0);
    expect(tick(timeline, state, T0 + 9_999).cue).toBeNull();
    const after = tick(timeline, state, T0 + 10 * SEC);
    expect(current(after.state)!.kind).toBe('open');
    expect(after.cue).toBe('start');
    const later = tick(timeline, after.state, T0 + 60 * MIN);
    expect(later.state.stepIndex).toBe(after.state.stepIndex);
    expect(view(timeline, later.state, T0 + 60 * MIN).stepRemainingMs).toBeNull();
  });

  it('Siguiente → «Siguiente: bloque B» → Empezar bloque B → cuenta regresiva', () => {
    let { state } = start(timeline, T0);
    state = tick(timeline, state, T0 + 10 * SEC).state;
    const toTransition = done(timeline, state, T0 + 5 * MIN);
    expect(current(toTransition.state)!.label).toBe('Siguiente: bloque B');
    expect(toTransition.cue).toBe('end');
    const toCountdown = done(timeline, toTransition.state, T0 + 6 * MIN);
    expect(current(toCountdown.state)!.kind).toBe('countdown');
    expect(toCountdown.cue).toBe('change');
  });
});

describe('clock — Tabata del bloque B', () => {
  const { state: atCountdown, now } = runTo('countdown:blk-b');
  const tabataStart = now + 10 * SEC;

  it('al volver de segundo plano salta varios intervalos y solo da el último aviso', () => {
    const { state } = tick(timeline, atCountdown, tabataStart);
    const back = tick(timeline, state, tabataStart + 125 * SEC); // 4 ciclos de 30 s + 5 s
    expect(back.entered).toHaveLength(8);
    expect(back.cue).toBe('start');
    expect(current(back.state)!.label).toBe('Trabajo 5/8 · Set 1/4');
    const v = view(timeline, back.state, tabataStart + 125 * SEC);
    expect(v.stepElapsedMs).toBe(5 * SEC);
    expect(v.stepRemainingMs).toBe(15 * SEC);
  });

  it('pantalla bloqueada 30 s en medio de un intervalo: el reloj sigue exacto', () => {
    const { state } = tick(timeline, atCountdown, tabataStart);
    const back = tick(timeline, state, tabataStart + 15 * SEC + 30 * SEC); // 20 trabajo + 10 descanso + 15
    expect(current(back.state)!.label).toBe('Trabajo 2/8 · Set 1/4');
    expect(view(timeline, back.state, tabataStart + 45 * SEC).stepRemainingMs).toBe(5 * SEC);
  });

  it('la pausa congela el tiempo', () => {
    let { state } = tick(timeline, atCountdown, tabataStart);
    state = pause(state, tabataStart + 5 * SEC);
    expect(tick(timeline, state, tabataStart + 10 * MIN).entered).toEqual([]);
    state = resume(state, tabataStart + 65 * SEC);
    expect(view(timeline, state, tabataStart + 70 * SEC).stepElapsedMs).toBe(10 * SEC);
    expect(tick(timeline, state, tabataStart + 79_999).entered).toEqual([]);
    expect(current(tick(timeline, state, tabataStart + 80 * SEC).state)!.label).toBe('Descanso');
  });

  it('16 min exactos sin deriva: termina el Tabata y espera a Empezar bloque C', () => {
    const { state } = tick(timeline, atCountdown, tabataStart);
    let s = state;
    // Ticks irregulares, como un navegador en segundo plano.
    for (let t = tabataStart; t < tabataStart + 960 * SEC; t += 7_919) s = tick(timeline, s, t).state;
    expect(current(s)!.kind).not.toBe('transition');
    s = tick(timeline, s, tabataStart + 960 * SEC).state;
    expect(current(s)!.label).toBe('Siguiente: bloque C');
    expect(s.stepStartedAt - state.stepStartedAt).toBe(960 * SEC);
  });

  it('saltar bloque va a la cuenta regresiva del bloque C', () => {
    const { state } = tick(timeline, atCountdown, tabataStart);
    const skipped = skipBlock(timeline, state, tabataStart + 40 * SEC);
    expect(current(skipped.state)!.id).toBe('countdown:blk-c');
    expect(skipped.state.log.at(-1)).toMatchObject({ stepId: 'transition:blk-c', reason: 'skipped' });
  });
});

describe('clock — chipper + AMRAP con tope de 30 min (bloque C)', () => {
  const { state: atCountdown, now } = runTo('countdown:blk-c');
  const capStart = now + 10 * SEC; // el tope arranca al terminar la cuenta regresiva (RF-62b)

  it('el tope no corre durante la cuenta regresiva', () => {
    expect(view(timeline, atCountdown, now + 5 * SEC).capRemainingMs).toBeNull();
    const { state } = tick(timeline, atCountdown, capStart);
    expect(view(timeline, state, capStart).capRemainingMs).toBe(30 * MIN);
  });

  it('avanza tramo por tramo y el AMRAP usa el tiempo restante; a los 30:00 se cierra solo', () => {
    let { state } = tick(timeline, atCountdown, capStart);
    state = done(timeline, state, capStart + 4 * MIN).state;
    state = done(timeline, state, capStart + 12 * MIN).state;
    const amrap = done(timeline, state, capStart + 18 * MIN);
    expect(current(amrap.state)!.label).toBe('AMRAP en el tiempo restante');
    const v = view(timeline, amrap.state, capStart + 18 * MIN);
    expect(v.stepRemainingMs).toBe(12 * MIN);
    expect(v.capElapsedMs).toBe(18 * MIN);

    expect(tick(timeline, amrap.state, capStart + 30 * MIN - 1).entered).toEqual([]);
    const closed = tick(timeline, amrap.state, capStart + 30 * MIN);
    expect(current(closed.state)!.label).toBe('Siguiente: bloque D');
    expect(closed.state.log.at(-1)).toMatchObject({ stepId: 'c-2:0', reason: 'cap', endedAt: closed.state.stepStartedAt });
  });

  it('si el tope vence en medio del chipper, se saltan los tramos restantes y el AMRAP', () => {
    let { state } = tick(timeline, atCountdown, capStart);
    state = done(timeline, state, capStart + 10 * MIN).state;
    const closed = tick(timeline, state, capStart + 31 * MIN);
    expect(current(closed.state)!.label).toBe('Siguiente: bloque D');
    expect(closed.state.log.slice(-3).map((l) => [l.stepId, l.reason])).toEqual([
      ['c-1:1', 'cap'],
      ['c-1:2', 'cap'],
      ['c-2:0', 'cap'],
    ]);
  });

  it('el tope se descuenta de las pausas', () => {
    let { state } = tick(timeline, atCountdown, capStart);
    state = pause(state, capStart + 10 * MIN);
    state = resume(state, capStart + 15 * MIN);
    expect(view(timeline, state, capStart + 20 * MIN).capRemainingMs).toBe(15 * MIN);
  });
});

describe('clock — fin del WOD y Death By', () => {
  it('al terminar el último bloque avisa «finish»', () => {
    const { state, now } = runTo('countdown:blk-d');
    const end = tick(timeline, state, now + 10 * SEC + 5 * MIN);
    expect(end.cue).toBe('finish');
    expect(end.state.status).toBe('finished');
    expect(done(timeline, end.state, now + 6 * MIN).state).toBe(end.state);
  });

  it('Death By muestra el minuto en curso y las reps que tocan', () => {
    const doc: WodDoc = {
      schemaVersion: 1,
      name: 'db',
      blocks: [
        {
          id: 'b',
          category: 'otro',
          name: 'B',
          mode: 'individual',
          parts: [{ id: 'p', params: { mechanic: 'death_by', every_s: 60, start_reps: 1, step: 1 }, rounds: [] }],
        },
      ],
    };
    const t = compile(doc, 'fun', 'm', seed.exercises);
    const s = tick(t, start(t, T0).state, T0 + 10 * SEC).state;
    expect(view(t, s, T0 + 10 * SEC + 3 * MIN + 20 * SEC).deathBy).toEqual({ minute: 3, reps: 4, msToNextMinute: 40 * SEC });
    expect(done(t, s, T0 + 10 * SEC + 4 * MIN).cue).toBe('finish'); // «Fallé»
  });
});
