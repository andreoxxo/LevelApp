import type { Block, Level, Part, Round, Sex, WodDoc } from '@/types/wod';

import { resolveItem } from './resolve';
import type { ExerciseCatalog, ResolvedItem, Step, Timeline } from './types';

/** Cuenta regresiva antes de cada bloque (RF-62). */
export const BLOCK_COUNTDOWN_MS = 10_000;

export const blockLetter = (index: number) => String.fromCharCode(65 + index);

/**
 * WOD + nivel + sexo → lista plana de pasos (docs/02 §4.1).
 * Por bloque: [transición] → cuenta regresiva de 10 s → pasos de cada parte.
 * Todos los pasos de las partes de un bloque con `cap_s` comparten su tope, que arranca
 * al terminar la cuenta regresiva (RF-62b).
 */
export function compile(wod: WodDoc, level: Level, sex: Sex, catalog: ExerciseCatalog): Timeline {
  const steps: Step[] = [];
  const caps: Record<string, number> = {};

  wod.blocks.forEach((block, blockIndex) => {
    const letter = blockLetter(blockIndex);
    const previous = wod.blocks[blockIndex - 1];
    if (previous) {
      const pauseS = previous.rest_after_s;
      steps.push({
        ...stepBase(`transition:${block.id}`, blockIndex, -1),
        kind: 'transition',
        label: pauseS ? `Pausa · Siguiente: bloque ${letter}` : `Siguiente: bloque ${letter}`,
        durationMs: pauseS ? pauseS * 1000 : null,
        cue: 'end',
      });
    }

    steps.push({
      ...stepBase(`countdown:${block.id}`, blockIndex, -1),
      kind: 'countdown',
      label: `Bloque ${letter} · ${block.name}`,
      durationMs: BLOCK_COUNTDOWN_MS,
      cue: 'change',
    });

    const blockGroups: string[] = [];
    if (block.cap_s) {
      caps[block.id] = block.cap_s * 1000;
      blockGroups.push(block.id);
    }

    if (block.parts.length === 0) {
      steps.push({
        ...stepBase(`free:${block.id}`, blockIndex, 0),
        kind: block.duration_s ? 'work' : 'open',
        label: block.name,
        durationMs: block.duration_s ? block.duration_s * 1000 : null,
        capGroupIds: blockGroups,
        cue: 'start',
      });
      return;
    }

    block.parts.forEach((part, partIndex) => {
      const ctx = new PartContext(block, blockIndex, part, partIndex, blockGroups, caps, level, sex, catalog);
      steps.push(...partSteps(ctx));
    });
  });

  return { steps, caps };
}

class PartContext {
  readonly groups: string[];
  /** La parte con `remaining` dura lo que sobre del tope del bloque (RF-64). */
  readonly untilCapEnd: boolean;

  constructor(
    readonly block: Block,
    readonly blockIndex: number,
    readonly part: Part,
    readonly partIndex: number,
    blockGroups: string[],
    caps: Record<string, number>,
    private readonly level: Level,
    private readonly sex: Sex,
    private readonly catalog: ExerciseCatalog,
  ) {
    const params = part.params;
    const remaining = 'remaining' in params && params.remaining === true && blockGroups.length > 0;
    const partCap = 'cap_s' in params && !remaining ? params.cap_s : undefined;
    this.groups = [...blockGroups];
    if (partCap) {
      caps[part.id] = partCap * 1000;
      this.groups.push(part.id);
    }
    this.untilCapEnd = remaining;
  }

  resolve(round: Round, ladderIndex?: number): ResolvedItem[] {
    return round.items.map((item) => {
      const resolved = resolveItem(item, this.block, this.level, this.sex, this.catalog);
      return ladderIndex === undefined ? resolved : atLadder(resolved, ladderIndex);
    });
  }

  allItems(): ResolvedItem[] {
    return this.part.rounds.flatMap((round) => this.resolve(round));
  }

  step(n: number, fields: Pick<Step, 'kind' | 'label' | 'durationMs' | 'cue'> & Partial<Step>): Step {
    return {
      ...stepBase(`${this.part.id}:${n}`, this.blockIndex, this.partIndex),
      capGroupIds: this.groups,
      ...fields,
    };
  }
}

function partSteps(ctx: PartContext): Step[] {
  const { part } = ctx;
  const params = part.params;
  const rounds = part.rounds;
  const out: Step[] = [];
  let n = 0;
  const work = (label: string, items: ResolvedItem[], seconds: number) =>
    out.push(ctx.step(n++, { kind: 'work', label, items, durationMs: seconds * 1000, cue: 'start' }));
  const rest = (label: string, seconds: number) => {
    if (seconds > 0) out.push(ctx.step(n++, { kind: 'rest', label, durationMs: seconds * 1000, cue: 'change' }));
  };
  const open = (label: string, items: ResolvedItem[]) =>
    out.push(ctx.step(n++, { kind: 'open', label, items, durationMs: null, untilCapEnd: ctx.untilCapEnd, cue: 'start' }));

  switch (params.mechanic) {
    case 'tabata': {
      // Un Round por set; si hay menos rounds que sets, se repiten en ciclo.
      // Varios ítems en un set se alternan por intervalo de trabajo (RF-62c).
      for (let s = 0; s < params.sets; s++) {
        const round = rounds[s % Math.max(rounds.length, 1)];
        const items = round ? ctx.resolve(round) : [];
        const setLabel = params.sets > 1 ? ` · Set ${s + 1}/${params.sets}` : '';
        for (let i = 0; i < params.rounds; i++) {
          const item = items[i % Math.max(items.length, 1)];
          work(`Trabajo ${i + 1}/${params.rounds}${setLabel}`, item ? [item] : [], params.work_s);
          rest('Descanso', params.rest_s);
        }
        if (s < params.sets - 1) rest('Descanso entre sets', params.rest_between_sets_s ?? 0);
      }
      break;
    }
    case 'intervals': {
      for (let i = 0; i < params.rounds; i++) {
        const round = rounds[i % Math.max(rounds.length, 1)];
        work(`Trabajo ${i + 1}/${params.rounds}`, round ? ctx.resolve(round, i) : [], params.work_s);
        rest('Descanso', params.rest_s);
      }
      break;
    }
    case 'emom': {
      // Cada intervalo toma la siguiente ronda en ciclo; una escalera de reps avanza por repetición.
      for (let i = 0; i < params.rounds; i++) {
        const R = Math.max(rounds.length, 1);
        const round = rounds[i % R];
        work(intervalLabel(params.every_s, i, params.rounds), round ? ctx.resolve(round, Math.floor(i / R)) : [], params.every_s);
      }
      break;
    }
    case 'emom_alt': {
      const items = ctx.allItems();
      for (let i = 0; i < params.rounds; i++) {
        const item = items[i % Math.max(items.length, 1)];
        work(intervalLabel(params.every_s, i, params.rounds), item ? [atLadder(item, Math.floor(i / Math.max(items.length, 1)))] : [], params.every_s);
      }
      break;
    }
    case 'stations': {
      for (let r = 0; r < params.rounds; r++) {
        const items = rounds.flatMap((round) => ctx.resolve(round, r));
        items.forEach((item, i) => {
          work(`Estación ${i + 1}/${items.length} · Ronda ${r + 1}/${params.rounds}`, [item], params.station_s);
          rest('Descanso', params.rest_s ?? 0);
        });
      }
      break;
    }
    case 'amrap': {
      const label = part.label ?? 'AMRAP';
      if (params.duration_s && !ctx.untilCapEnd) work(label, ctx.allItems(), params.duration_s);
      else out.push(ctx.step(n++, { kind: 'work', label, items: ctx.allItems(), durationMs: null, untilCapEnd: ctx.untilCapEnd, cue: 'start' }));
      break;
    }
    case 'for_time': {
      const reps = params.rounds ?? 1;
      for (let r = 0; r < reps; r++) {
        rounds.forEach((round, t) => {
          const roundLabel = reps > 1 ? `Ronda ${r + 1}/${reps}` : (round.label ?? part.label ?? 'For Time');
          const tramo = rounds.length > 1 ? ` · ${round.label ?? `Tramo ${t + 1}/${rounds.length}`}` : '';
          open(reps > 1 ? `${roundLabel}${tramo}` : roundLabel, ctx.resolve(round, r));
        });
      }
      break;
    }
    case 'chipper': {
      rounds.forEach((round, t) => {
        open(`Tramo ${t + 1}/${rounds.length}${round.label ? `: ${round.label}` : ''}`, ctx.resolve(round));
      });
      break;
    }
    case 'strength': {
      const items = ctx.allItems();
      for (let s = 0; s < params.sets; s++) {
        open(`Serie ${s + 1}/${params.sets}`, items.map((item) => atLadder(item, s)));
        if (s < params.sets - 1) rest('Descanso', params.rest_s ?? 0);
      }
      break;
    }
    case 'death_by': {
      out.push(
        ctx.step(n++, {
          kind: 'work',
          label: part.label ?? 'Death By',
          items: ctx.allItems(),
          durationMs: null,
          deathBy: { everyMs: params.every_s * 1000, startReps: params.start_reps, step: params.step },
          cue: 'start',
        }),
      );
      break;
    }
    case 'free': {
      const label = part.label ?? ctx.block.name;
      if (params.duration_s) work(label, ctx.allItems(), params.duration_s);
      else open(label, ctx.allItems());
      break;
    }
  }
  return out;
}

function stepBase(id: string, blockIndex: number, partIndex: number): Omit<Step, 'kind' | 'label' | 'durationMs' | 'cue'> {
  return { id, blockIndex, partIndex, items: [], capGroupIds: [], untilCapEnd: false };
}

const intervalLabel = (everyS: number, i: number, total: number) =>
  `${everyS === 60 ? 'Minuto' : 'Intervalo'} ${i + 1}/${total}`;

/** Escalera de reps (10-8-6-4-4): en la repetición k se muestra solo su número. */
function atLadder(item: ResolvedItem, k: number): ResolvedItem {
  const reps = item.rx.reps;
  if (!Array.isArray(reps) || reps.length === 0) return item;
  return { ...item, rx: { ...item.rx, reps: reps[Math.min(k, reps.length - 1)]! } };
}
