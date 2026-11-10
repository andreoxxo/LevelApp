import type { Level, Sex, WodDoc } from '@/types/wod';

import { resolveBlockItems } from './resolve';
import type { ExerciseCatalog, ResolvedItem } from './types';

export type Accessory = { slug: string; name: string; kind: 'personal' | 'box' };

/** Siempre en la lista (docs/03 §3, paso 5). */
export const ALWAYS_ACCESSORY = 'toalla-agua';

export type AccessoryInput = {
  wod: WodDoc;
  level: Level;
  sex: Sex;
  catalog: ExerciseCatalog;
  /** exercise_id → slugs de accesorios (tabla `exercise_accessories`). */
  links: Record<string, string[]>;
  /** Tabla `accessories`, en el orden en que se muestran. */
  accessories: Accessory[];
};

/** Lista de accesorios del WOD para un nivel, sin duplicados, separada en personales y del box (RF-52). */
export function wodAccessories({ wod, level, sex, catalog, links, accessories }: AccessoryInput) {
  const exerciseIds = new Set<string>();
  for (const block of wod.blocks) {
    for (const item of resolveBlockItems(block, level, sex, catalog)) collectExerciseIds(item, exerciseIds);
  }

  const slugs = new Set<string>();
  for (const id of exerciseIds) for (const slug of links[id] ?? []) slugs.add(slug);
  for (const slug of wod.accessories_override?.add ?? []) slugs.add(slug);
  for (const slug of wod.accessories_override?.remove ?? []) slugs.delete(slug);
  slugs.add(ALWAYS_ACCESSORY);

  const selected = accessories.filter((a) => slugs.has(a.slug));
  return {
    personal: selected.filter((a) => a.kind === 'personal'),
    box: selected.filter((a) => a.kind === 'box'),
  };
}

function collectExerciseIds(item: ResolvedItem, out: Set<string>) {
  if (item.movement.type === 'complex') for (const c of item.movement.components) out.add(c.exercise_id);
  else out.add(item.movement.exercise_id);
  for (const alt of item.alternatives) out.add(alt.movement.exercise_id);
  if (item.partner?.waiting) out.add(item.partner.waiting.movement.exercise_id);
}
