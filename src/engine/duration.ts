import type { Block, MechanicParams, WodDoc } from '@/types/wod';

export type BlockDuration = {
  blockId: string;
  seconds: number;
  /** De dónde sale el tiempo; 'none' = el constructor lo marca «sin tiempo» (RF-28). */
  source: 'duration' | 'cap' | 'mechanic' | 'none';
};

export type WodDuration = {
  /** Suma de los tiempos de los bloques (RF-28). */
  totalS: number;
  /** Suma de las pausas entre bloques (RF-32), aparte del total. */
  pausesS: number;
  blocks: BlockDuration[];
  untimedBlockIds: string[];
};

/** Duración total para el constructor (docs/03 §4): duration_s → cap_s → mecánica determinista → 0. */
export function wodDuration(wod: WodDoc): WodDuration {
  const blocks = wod.blocks.map(blockDuration);
  const pausesS = wod.blocks.slice(0, -1).reduce((sum, b) => sum + (b.rest_after_s ?? 0), 0);
  return {
    totalS: blocks.reduce((sum, b) => sum + b.seconds, 0),
    pausesS,
    blocks,
    untimedBlockIds: blocks.filter((b) => b.source === 'none').map((b) => b.blockId),
  };
}

export function blockDuration(block: Block): BlockDuration {
  if (block.duration_s !== undefined) return { blockId: block.id, seconds: block.duration_s, source: 'duration' };
  if (block.cap_s !== undefined) return { blockId: block.id, seconds: block.cap_s, source: 'cap' };
  const parts = block.parts.map((part) => mechanicSeconds(part.params, part.rounds.flatMap((r) => r.items).length));
  if (parts.length > 0 && parts.every((s) => s !== null)) {
    return { blockId: block.id, seconds: parts.reduce((sum, s) => sum + s, 0), source: 'mechanic' };
  }
  return { blockId: block.id, seconds: 0, source: 'none' };
}

/** Segundos de una parte cuando la mecánica los fija; null si dependen del atleta. */
export function mechanicSeconds(params: MechanicParams, itemCount: number): number | null {
  switch (params.mechanic) {
    case 'tabata':
      return params.sets * params.rounds * (params.work_s + params.rest_s) + (params.sets - 1) * (params.rest_between_sets_s ?? 0);
    case 'intervals':
      return params.rounds * (params.work_s + params.rest_s);
    case 'emom':
    case 'emom_alt':
      return params.every_s * params.rounds;
    case 'stations':
      return itemCount > 0 ? params.rounds * itemCount * (params.station_s + (params.rest_s ?? 0)) : null;
    case 'amrap':
      return params.remaining ? null : (params.duration_s ?? null);
    case 'for_time':
    case 'chipper':
      return params.remaining ? null : (params.cap_s ?? null);
    case 'free':
      return params.duration_s ?? null;
    case 'death_by':
    case 'strength':
      return null;
  }
}
