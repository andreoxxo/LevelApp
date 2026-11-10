/** @jest-environment node */
import { loadFixtureWod } from '@/test-utils/fixtures';
import type { Block } from '@/types/wod';

import { blockDuration, mechanicSeconds, wodDuration } from '../duration';

describe('wodDuration — fixture del 24 oct', () => {
  const result = wodDuration(loadFixtureWod());

  it('suma 51 min (A sin tiempo + B 16 + C 30 + D 5)', () => {
    expect(result.totalS).toBe(3060);
    expect(result.blocks.map((b) => [b.blockId, b.seconds, b.source])).toEqual([
      ['blk-a', 0, 'none'],
      ['blk-b', 960, 'duration'],
      ['blk-c', 1800, 'duration'],
      ['blk-d', 300, 'duration'],
    ]);
  });

  it('marca el bloque A como «sin tiempo»', () => {
    expect(result.untimedBlockIds).toEqual(['blk-a']);
  });

  it('el duration_s del Tabata coincide con su mecánica (4 × 8 × 30 s)', () => {
    const tabata = loadFixtureWod().blocks[1]!.parts[0]!;
    expect(mechanicSeconds(tabata.params, 8)).toBe(960);
  });
});

describe('blockDuration', () => {
  const base: Block = { id: 'x', category: 'otro', name: 'x', mode: 'individual', parts: [] };

  it('usa el cap si no hay tiempo asignado', () => {
    expect(blockDuration({ ...base, cap_s: 600 })).toEqual({ blockId: 'x', seconds: 600, source: 'cap' });
  });

  it('calcula desde la mecánica cuando todas las partes son deterministas', () => {
    const block: Block = {
      ...base,
      parts: [
        { id: 'p1', params: { mechanic: 'emom', every_s: 120, rounds: 5 }, rounds: [] },
        { id: 'p2', params: { mechanic: 'tabata', work_s: 20, rest_s: 10, rounds: 8, sets: 2, rest_between_sets_s: 60 }, rounds: [] },
        { id: 'p3', params: { mechanic: 'amrap', duration_s: 180 }, rounds: [] },
      ],
    };
    expect(blockDuration(block)).toEqual({ blockId: 'x', seconds: 600 + 540 + 180, source: 'mechanic' });
  });

  it('cuenta 0 si alguna parte depende del atleta', () => {
    const block: Block = {
      ...base,
      parts: [
        { id: 'p1', params: { mechanic: 'emom', every_s: 60, rounds: 10 }, rounds: [] },
        { id: 'p2', params: { mechanic: 'for_time' }, rounds: [] },
      ],
    };
    expect(blockDuration(block).source).toBe('none');
  });

  it('suma las pausas entre bloques aparte, sin contar la del último', () => {
    const wod = loadFixtureWod();
    wod.blocks[1]!.rest_after_s = 120;
    wod.blocks[3]!.rest_after_s = 999;
    const result = wodDuration(wod);
    expect(result.pausesS).toBe(120);
    expect(result.totalS).toBe(3060);
  });
});
