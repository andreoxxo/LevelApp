import type { Block, ExerciseRef, Item, Level, LevelAdjust, Prescription, Sex, WeightMF } from '@/types/wod';

import type { ExerciseCatalog, LoadKind, ResolvedItem, ResolvedWeight } from './types';

/**
 * Aplica nivel y sexo a un ítem (docs/03 «Resolución por nivel»):
 * 1. Sustitución del nivel (su rx se mezcla sobre la original; el implemento, el peso y las
 *    alternativas del movimiento original no pasan al sustituto).
 * 2. Peso: levels[L].weights[item] → rx.weight → respaldo del bloque según el implemento.
 * 3. Reps y metros del nivel.
 * 4. volume_factor sobre reps y metros, redondeando hacia arriba.
 */
export function resolveItem(item: Item, block: Block, level: Level, sex: Sex, catalog: ExerciseCatalog): ResolvedItem {
  const adjust: LevelAdjust = block.levels?.[level] ?? {};
  const substitution = adjust.substitutions?.[item.id];

  const movement = substitution ? substitution.movement : item.movement;
  const baseRx: Prescription = substitution
    ? { ...withoutKeys(item.rx, ['implement', 'weight']), ...substitution.rx }
    : item.rx;

  const weight = resolveWeight(item.id, movement, baseRx, adjust, sex, catalog);

  const factor = adjust.volume_factor ?? 1;
  const reps = adjust.reps?.[item.id] ?? baseRx.reps;
  const meters = adjust.meters?.[item.id] ?? baseRx.meters;
  const rx = withoutKeys(baseRx, ['weight']);
  if (reps !== undefined) rx.reps = scaleReps(reps, factor);
  if (meters !== undefined) rx.meters = scale(meters, factor);

  const alternatives = substitution
    ? []
    : (item.alternatives ?? []).map((alt) => ({ movement: alt.movement, rx: scaleRx(withoutKeys(alt.rx, ['weight']), factor) }));

  return {
    id: item.id,
    movement,
    substituted: Boolean(substitution),
    rx,
    weight,
    alternatives,
    ...(item.partner ? { partner: item.partner } : {}),
  };
}

function resolveWeight(
  itemId: string,
  movement: Item['movement'],
  rx: Prescription,
  adjust: LevelAdjust,
  sex: Sex,
  catalog: ExerciseCatalog,
): ResolvedWeight | null {
  const pick = (w: WeightMF, source: ResolvedWeight['source']): ResolvedWeight => ({ value: w[sex], unit: w.unit, source });

  const levelItem = adjust.weights?.[itemId];
  if (levelItem) return pick(levelItem, 'level_item');
  if (rx.weight) return pick(rx.weight, 'rx');

  const load = loadKind(movement, rx, catalog);
  const fallback = load ? adjust[load] : undefined;
  return load && fallback ? pick(fallback, load) : null;
}

/** Implemento con carga: primero `rx.implement` si nombra uno solo; si no, el del ejercicio. */
export function loadKind(movement: Item['movement'], rx: Prescription, catalog: ExerciseCatalog): LoadKind | null {
  const fromRx = rx.implement ? loadFromText(rx.implement) : null;
  if (fromRx) return fromRx;

  const exercises: ExerciseRef[] = movement.type === 'complex' ? movement.components : [movement];
  const infos = exercises.map((e) => catalog[e.exercise_id]).filter((info) => info !== undefined);
  if (infos.some((info) => info.uses_barbell)) return 'barbell';
  for (const info of infos) {
    const text = info.implement.toLowerCase();
    if (text.startsWith('mancuerna')) return 'dumbbell';
    if (text.startsWith('kettlebell')) return 'kettlebell';
  }
  return null;
}

/** «barra» → barbell; «barra o mancuerna» → null (ambiguo, decide el ejercicio). */
function loadFromText(text: string): LoadKind | null {
  const t = text.toLowerCase();
  if (/\so\s/.test(t)) return null;
  if (t.includes('fija')) return null; // barra fija no es carga
  if (t.includes('barra')) return 'barbell';
  if (t.includes('mancuerna')) return 'dumbbell';
  if (t.includes('kettlebell')) return 'kettlebell';
  return null;
}

/** Resuelve todos los ítems de un bloque, en orden (útil para la vista previa y los accesorios). */
export function resolveBlockItems(block: Block, level: Level, sex: Sex, catalog: ExerciseCatalog): ResolvedItem[] {
  return block.parts.flatMap((part) =>
    part.rounds.flatMap((round) => round.items.map((item) => resolveItem(item, block, level, sex, catalog))),
  );
}

const scale = (n: number, factor: number) => (factor === 1 ? n : Math.ceil(n * factor));
const scaleReps = (reps: number | number[], factor: number) =>
  Array.isArray(reps) ? reps.map((r) => scale(r, factor)) : scale(reps, factor);

function scaleRx<T extends Prescription>(rx: T, factor: number): T {
  const out = { ...rx };
  if (out.reps !== undefined) out.reps = scaleReps(out.reps, factor);
  if (out.meters !== undefined) out.meters = scale(out.meters, factor);
  return out;
}

function withoutKeys<T extends object, K extends keyof T>(obj: T, keys: K[]): Omit<T, K> {
  const out = { ...obj };
  for (const key of keys) delete out[key];
  return out;
}
