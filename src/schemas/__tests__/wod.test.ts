/** @jest-environment node */
import { loadFixtureWod } from '@/test-utils/fixtures';

import { wodDocSchema } from '../wod';

describe('wodDocSchema', () => {
  it('valida el WOD real del 24 oct', () => {
    const wod = loadFixtureWod();
    expect(wod.blocks.map((b) => b.id)).toEqual(['blk-a', 'blk-b', 'blk-c', 'blk-d']);
    expect(wod).not.toHaveProperty('$comment');
  });

  it('rechaza ids repetidos', () => {
    const wod = loadFixtureWod();
    wod.blocks[1]!.parts[0]!.rounds[0]!.items[0]!.id = 'c-du';
    const result = wodDocSchema.safeParse(wod);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe('id repetido: c-du');
  });

  it('rechaza mecánicas desconocidas y parámetros faltantes', () => {
    const wod = loadFixtureWod();
    const bad = structuredClone(wod) as unknown as { blocks: { parts: { params: unknown }[] }[] };
    bad.blocks[1]!.parts[0]!.params = { mechanic: 'tabata', work_s: 20 };
    expect(wodDocSchema.safeParse(bad).success).toBe(false);
    bad.blocks[1]!.parts[0]!.params = { mechanic: 'hiit' };
    expect(wodDocSchema.safeParse(bad).success).toBe(false);
  });

  it('acepta la pausa entre bloques (RF-32)', () => {
    const wod = loadFixtureWod();
    wod.blocks[1]!.rest_after_s = 120;
    expect(wodDocSchema.parse(wod).blocks[1]!.rest_after_s).toBe(120);
  });
});
