/** @jest-environment node */
import { loadFixtureWod, seed } from '@/test-utils/fixtures';
import type { Block, WodDoc } from '@/types/wod';

import { BLOCK_COUNTDOWN_MS, compile } from '../compile';
import type { Step } from '../types';

const wod = loadFixtureWod();
const timeline = compile(wod, 'fit', 'm', seed.exercises);
const ofBlock = (i: number) => timeline.steps.filter((s) => s.blockIndex === i);
const names = (s: Step) =>
  s.items.map((i) => (i.movement.type === 'exercise' ? i.movement.exercise_name : i.movement.name));

describe('compile — estructura entre bloques', () => {
  it('cada bloque empieza con una cuenta regresiva de 10 s', () => {
    const countdowns = timeline.steps.filter((s) => s.kind === 'countdown');
    expect(countdowns.map((s) => s.label)).toEqual([
      'Bloque A · Movilidad articular',
      'Bloque B · PWR abs + calentamiento',
      'Bloque C · Quema de grasa y definición',
      'Bloque D · Estiramiento y respiración',
    ]);
    expect(countdowns.every((s) => s.durationMs === BLOCK_COUNTDOWN_MS)).toBe(true);
    expect(timeline.steps[0]!.kind).toBe('countdown');
  });

  it('sin pausa definida, entre bloques espera a «Empezar bloque X» (RF-62a)', () => {
    const transitions = timeline.steps.filter((s) => s.kind === 'transition');
    expect(transitions.map((s) => [s.label, s.durationMs])).toEqual([
      ['Siguiente: bloque B', null],
      ['Siguiente: bloque C', null],
      ['Siguiente: bloque D', null],
    ]);
  });

  it('con pausa del coach (RF-32), la transición dura ese tiempo', () => {
    const doc: WodDoc = structuredClone(wod);
    doc.blocks[1]!.rest_after_s = 90;
    const t = compile(doc, 'fit', 'm', seed.exercises).steps.find((s) => s.id === 'transition:blk-c')!;
    expect(t.label).toBe('Pausa · Siguiente: bloque C');
    expect(t.durationMs).toBe(90_000);
  });

  it('el bloque A (free sin tiempo) es un paso abierto', () => {
    const [, step] = ofBlock(0);
    expect(step).toMatchObject({ kind: 'open', durationMs: null, label: 'Movilidad articular' });
    expect(names(step!)).toEqual(['Movilidad articular']);
  });

  it('el bloque D (free 300 s) es un paso de trabajo de 5 min', () => {
    const steps = ofBlock(3).filter((s) => s.kind === 'work');
    expect(steps).toHaveLength(1);
    expect(steps[0]!.durationMs).toBe(300_000);
  });
});

describe('compile — Tabata 4/4 del bloque B', () => {
  const steps = ofBlock(1).filter((s) => s.partIndex === 0);
  const work = steps.filter((s) => s.kind === 'work');
  const rest = steps.filter((s) => s.kind === 'rest');

  it('4 sets × 8 intervalos de 20 s trabajo / 10 s descanso', () => {
    expect(work).toHaveLength(32);
    expect(rest).toHaveLength(32);
    expect(work.every((s) => s.durationMs === 20_000)).toBe(true);
    expect(rest.every((s) => s.durationMs === 10_000)).toBe(true);
    expect(steps.reduce((sum, s) => sum + (s.durationMs ?? 0), 0)).toBe(960_000);
  });

  it('alterna jumping jacks y el ejercicio de cada set (RF-62c)', () => {
    expect(work.slice(0, 4).map((s) => names(s)[0])).toEqual(['Jumping jacks', 'Snatch deadlift', 'Jumping jacks', 'Snatch deadlift']);
    expect(names(work[8]!)).toEqual(['Jumping jacks']);
    expect(names(work[9]!)).toEqual(['Snatch high pull']);
    expect(names(work[31]!)).toEqual(['Power snatch']);
  });

  it('etiqueta intervalo y set', () => {
    expect(work[0]!.label).toBe('Trabajo 1/8 · Set 1/4');
    expect(work[31]!.label).toBe('Trabajo 8/8 · Set 4/4');
  });

  it('sin time cap', () => {
    expect(steps.every((s) => s.capGroupIds.length === 0)).toBe(true);
  });
});

describe('compile — chipper + AMRAP en el tiempo restante (bloque C)', () => {
  const steps = ofBlock(2).filter((s) => s.partIndex >= 0);

  it('registra el tope de 30 min del bloque', () => {
    expect(timeline.caps).toEqual({ 'blk-c': 1_800_000 });
  });

  it('tres tramos abiertos y un AMRAP que dura hasta el fin del tope, todos bajo el mismo tope', () => {
    expect(steps.map((s) => [s.kind, s.label, s.durationMs, s.untilCapEnd])).toEqual([
      ['open', 'Tramo 1/3: Entrada', null, true],
      ['open', 'Tramo 2/3: Clean complex', null, true],
      ['open', 'Tramo 3/3: Carrera', null, true],
      ['work', 'AMRAP en el tiempo restante', null, true],
    ]);
    expect(steps.every((s) => s.capGroupIds.join() === 'blk-c')).toBe(true);
  });

  it('la cuenta regresiva no está dentro del tope (RF-62b)', () => {
    expect(ofBlock(2).find((s) => s.kind === 'countdown')!.capGroupIds).toEqual([]);
  });

  it('los ítems llegan resueltos con el nivel (FIT, hombre)', () => {
    const complex = steps[1]!.items[0]!;
    expect(complex.weight).toMatchObject({ value: 115, unit: 'lb' });
    expect(steps[3]!.items.map((i) => i.weight?.value ?? null)).toEqual([null, 75, null, 115]);
  });
});

describe('compile — otras mecánicas', () => {
  const block = (parts: Block['parts'], extra: Partial<Block> = {}): WodDoc => ({
    schemaVersion: 1,
    name: 't',
    blocks: [{ id: 'b', category: 'otro', name: 'B', mode: 'individual', parts, ...extra }],
  });
  const item = (id: string, reps?: number | number[]) => ({
    id,
    movement: { type: 'exercise' as const, exercise_id: 'thruster', exercise_name: id },
    rx: reps === undefined ? {} : { reps },
  });
  const run = (doc: WodDoc) => compile(doc, 'fun', 'f', seed.exercises).steps.filter((s) => s.partIndex >= 0);

  it('EMOM cada 2 min × 5 con escalera 10-8-6-4-4', () => {
    const steps = run(block([{ id: 'p', params: { mechanic: 'emom', every_s: 120, rounds: 5 }, rounds: [{ id: 'r', items: [item('x', [10, 8, 6, 4, 4])] }] }]));
    expect(steps.map((s) => [s.label, s.durationMs, s.items[0]!.rx.reps])).toEqual([
      ['Intervalo 1/5', 120_000, 10],
      ['Intervalo 2/5', 120_000, 8],
      ['Intervalo 3/5', 120_000, 6],
      ['Intervalo 4/5', 120_000, 4],
      ['Intervalo 5/5', 120_000, 4],
    ]);
  });

  it('EMOM alternado toma el siguiente ítem en ciclo', () => {
    const steps = run(block([{ id: 'p', params: { mechanic: 'emom_alt', every_s: 60, rounds: 4 }, rounds: [{ id: 'r', items: [item('a'), item('b'), item('c')] }] }]));
    expect(steps.map((s) => [s.label, names(s)[0]])).toEqual([
      ['Minuto 1/4', 'a'],
      ['Minuto 2/4', 'b'],
      ['Minuto 3/4', 'c'],
      ['Minuto 4/4', 'a'],
    ]);
  });

  it('For Time 3 rondas con su propio cap: un paso abierto por ronda', () => {
    const doc = block([{ id: 'p', params: { mechanic: 'for_time', rounds: 3, cap_s: 600 }, rounds: [{ id: 'r', items: [item('x', [21, 15, 9])] }] }]);
    const t = compile(doc, 'fun', 'f', seed.exercises);
    const steps = t.steps.filter((s) => s.partIndex >= 0);
    expect(steps.map((s) => [s.kind, s.label, s.items[0]!.rx.reps])).toEqual([
      ['open', 'Ronda 1/3', 21],
      ['open', 'Ronda 2/3', 15],
      ['open', 'Ronda 3/3', 9],
    ]);
    expect(t.caps).toEqual({ p: 600_000 });
    expect(steps.every((s) => s.capGroupIds.join() === 'p' && !s.untilCapEnd)).toBe(true);
  });

  it('Fuerza: series manuales con descanso entre series', () => {
    const steps = run(block([{ id: 'p', params: { mechanic: 'strength', sets: 3, rest_s: 90 }, rounds: [{ id: 'r', items: [item('x', [5, 3, 1])] }] }]));
    expect(steps.map((s) => [s.kind, s.label, s.durationMs])).toEqual([
      ['open', 'Serie 1/3', null],
      ['rest', 'Descanso', 90_000],
      ['open', 'Serie 2/3', null],
      ['rest', 'Descanso', 90_000],
      ['open', 'Serie 3/3', null],
    ]);
    expect(steps[4]!.items[0]!.rx.reps).toBe(1);
  });

  it('Estaciones: un intervalo por ítem en ciclo, con descanso', () => {
    const steps = run(block([{ id: 'p', params: { mechanic: 'stations', station_s: 45, rounds: 2, rest_s: 15 }, rounds: [{ id: 'r', items: [item('a'), item('b')] }] }]));
    expect(steps.filter((s) => s.kind === 'work').map((s) => s.label)).toEqual([
      'Estación 1/2 · Ronda 1/2',
      'Estación 2/2 · Ronda 1/2',
      'Estación 1/2 · Ronda 2/2',
      'Estación 2/2 · Ronda 2/2',
    ]);
    expect(steps).toHaveLength(8);
  });

  it('Death By: un paso sin fin que se repite cada minuto', () => {
    const [step] = run(block([{ id: 'p', params: { mechanic: 'death_by', every_s: 60, start_reps: 1, step: 1 }, rounds: [{ id: 'r', items: [item('x')] }] }]));
    expect(step).toMatchObject({ kind: 'work', durationMs: null, deathBy: { everyMs: 60_000, startReps: 1, step: 1 } });
  });

  it('AMRAP con duración fija', () => {
    const [step] = run(block([{ id: 'p', params: { mechanic: 'amrap', duration_s: 720 }, rounds: [{ id: 'r', items: [item('x', 10)] }] }]));
    expect(step).toMatchObject({ kind: 'work', durationMs: 720_000, untilCapEnd: false, label: 'AMRAP' });
  });

  it('AMRAP «remaining» sin tope en el bloque queda abierto, sin tope', () => {
    const [step] = run(block([{ id: 'p', params: { mechanic: 'amrap', remaining: true }, rounds: [] }]));
    expect(step).toMatchObject({ durationMs: null, untilCapEnd: false, capGroupIds: [] });
  });

  it('un bloque sin partes es un paso libre', () => {
    const steps = run(block([], { duration_s: 300 }));
    expect(steps).toEqual([expect.objectContaining({ kind: 'work', durationMs: 300_000 })]);
  });
});
