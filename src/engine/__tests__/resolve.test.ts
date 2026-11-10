/** @jest-environment node */
import { loadFixtureWod, seed } from '@/test-utils/fixtures';
import type { Block, Item, Level, Sex } from '@/types/wod';

import { resolveItem } from '../resolve';

const wod = loadFixtureWod();
const blockC = wod.blocks.find((b) => b.id === 'blk-c')!;

function findItem(block: Block, id: string): Item {
  for (const part of block.parts) for (const round of part.rounds) for (const item of round.items) if (item.id === id) return item;
  throw new Error(`no existe ${id}`);
}

const resolve = (id: string, level: Level, sex: Sex, block: Block = blockC) =>
  resolveItem(findItem(block, id), block, level, sex, seed.exercises);

describe('resolveItem — pesos por nivel y sexo (bloque C)', () => {
  it.each`
    level    | sex    | complex | thruster | unit
    ${'fun'} | ${'m'} | ${45}   | ${45}    | ${'lb'}
    ${'fun'} | ${'f'} | ${35}   | ${35}    | ${'lb'}
    ${'fit'} | ${'m'} | ${115}  | ${75}    | ${'lb'}
    ${'fit'} | ${'f'} | ${65}   | ${55}    | ${'lb'}
    ${'eli'} | ${'m'} | ${135}  | ${95}    | ${'lb'}
    ${'eli'} | ${'f'} | ${85}   | ${65}    | ${'lb'}
  `('$level/$sex: complex $complex, thruster $thruster', ({ level, sex, complex, thruster, unit }) => {
    expect(resolve('c-complex', level, sex).weight).toEqual({ value: complex, unit, source: 'barbell' });
    const thr = resolve('c-thr', level, sex).weight;
    expect(thr?.value).toBe(thruster);
    expect(thr?.source).toBe(level === 'fun' ? 'barbell' : 'level_item');
  });

  it('ejercicios sin carga no llevan peso', () => {
    expect(resolve('c-run', 'fit', 'm').weight).toBeNull();
    expect(resolve('c-du', 'eli', 'f').weight).toBeNull();
    expect(resolve('c-chin', 'eli', 'm').weight).toBeNull(); // barra fija no es carga
  });

  it('un ítem sin implemento en rx toma el del ejercicio (hang power clean usa barra)', () => {
    expect(resolve('c-shpc', 'fit', 'm').weight).toEqual({ value: 115, unit: 'lb', source: 'barbell' });
  });

  it('rx.implement «mancuerna» usa el peso de mancuerna del bloque', () => {
    const block = structuredClone(blockC);
    findItem(block, 'c-thr').rx.implement = 'mancuerna';
    delete block.levels!.fun!.weights;
    expect(resolve('c-thr', 'fun', 'f', block).weight).toEqual({ value: 5, unit: 'kg', source: 'dumbbell' });
  });

  it('rx.weight del ítem se usa si el nivel no define peso para ese ejercicio', () => {
    const block = structuredClone(blockC);
    findItem(block, 'c-inch').rx.weight = { m: 20, f: 14, unit: 'lb' };
    expect(resolve('c-inch', 'fit', 'f', block).weight).toEqual({ value: 14, unit: 'lb', source: 'rx' });
  });

  it('el bloque sin ajustes de nivel no da peso', () => {
    const blockB = wod.blocks.find((b) => b.id === 'blk-b')!;
    expect(resolve('b-ps', 'fit', 'm', blockB).weight).toBeNull();
  });
});

describe('resolveItem — sustituciones, distancias y volumen', () => {
  it('STA cambia complex por ball clean (20 reps) y la carrera por 500 m de remo', () => {
    const complex = resolve('c-complex', 'sta', 'm');
    expect(complex.substituted).toBe(true);
    expect(complex.movement).toEqual({ type: 'exercise', exercise_id: 'ball-clean', exercise_name: 'Ball clean' });
    expect(complex.rx).toEqual({ reps: 20, count: 'total' });
    expect(complex.weight).toBeNull();

    const run = resolve('c-run', 'sta', 'f');
    expect(run.movement).toMatchObject({ exercise_id: 'row' });
    expect(run.rx.meters).toBe(500);
  });

  it('la sustitución sin rx conserva la prescripción original', () => {
    const chin = resolve('c-chin', 'fun', 'm');
    expect(chin.movement).toMatchObject({ exercise_id: 'supinated-ring-row' });
    expect(chin.rx).toEqual({ reps: 20, count: 'total' });
  });

  it('FUN corre 600 m; FIT y ELI, 1000 m', () => {
    expect(resolve('c-run', 'fun', 'm').rx.meters).toBe(600);
    expect(resolve('c-run', 'fit', 'm').rx.meters).toBe(1000);
  });

  it('volume_factor 0.5 redondea hacia arriba reps, escaleras, metros y alternativas', () => {
    const block = structuredClone(blockC);
    block.levels!.sta = { volume_factor: 0.5 };
    findItem(block, 'c-inch').rx.reps = [9, 7, 5];
    expect(resolve('c-du', 'sta', 'm', block).rx.reps).toBe(150);
    expect(resolve('c-du', 'sta', 'm', block).alternatives[0]?.rx.reps).toBe(300);
    expect(resolve('c-inch', 'sta', 'm', block).rx.reps).toEqual([5, 4, 3]);
    expect(resolve('c-run', 'sta', 'm', block).rx.meters).toBe(500);
  });

  it('conserva alternativas y modo de pareja', () => {
    const du = resolve('c-du', 'fit', 'm');
    expect(du.alternatives).toEqual([
      { movement: { type: 'exercise', exercise_id: 'single-unders', exercise_name: 'Single unders' }, rx: { reps: 600, count: 'total' } },
    ]);
    expect(du.partner).toEqual({ mode: 'split' });
  });
});
