import { readFileSync } from 'fs';
import { join } from 'path';

import type { ExerciseCatalog, ExerciseInfo } from '@/engine/types';
import { wodDocSchema } from '@/schemas/wod';
import type { WodDoc } from '@/types/wod';

const ROOT = join(__dirname, '..', '..');

/** WOD real del 24 oct, validado con Zod. En el fixture, `exercise_id` es el slug. */
export function loadFixtureWod(): WodDoc {
  const raw = JSON.parse(readFileSync(join(ROOT, 'fixtures', 'wod-2026-10-24.json'), 'utf8'));
  return wodDocSchema.parse(raw);
}

/** Lee supabase/seed.sql para usar en los tests la misma biblioteca que la base (clave = slug). */
function readSeed() {
  const sql = readFileSync(join(ROOT, 'supabase', 'seed.sql'), 'utf8');
  const exercises: ExerciseCatalog = {};
  const exerciseRow = /^\s+\('([^']+)', '((?:[^']|'')*)', .*?, '[^']+', '[^']+', '((?:[^']|'')*)', (true|false)\)/gm;
  for (const m of sql.matchAll(exerciseRow)) {
    const [, slug, , implement, usesBarbell] = m;
    exercises[slug!] = { implement: implement!.replace(/''/g, "'"), uses_barbell: usesBarbell === 'true' } satisfies ExerciseInfo;
  }
  const accessoriesSection = sql.slice(sql.indexOf('insert into public.exercise_accessories'));
  const links: Record<string, string[]> = {};
  for (const m of accessoriesSection.matchAll(/^\s+\('([^']+)', '([^']+)'\)/gm)) {
    (links[m[1]!] ??= []).push(m[2]!);
  }
  const accessoriesSectionStart = sql.indexOf('insert into public.accessories');
  const accessoriesSql = sql.slice(accessoriesSectionStart, sql.indexOf('insert into public.exercises'));
  const accessories = [...accessoriesSql.matchAll(/^\s+\('([^']+)', '((?:[^']|'')*)', '(personal|box)'/gm)].map((m) => ({
    slug: m[1]!,
    name: m[2]!.replace(/''/g, "'"),
    kind: m[3] as 'personal' | 'box',
  }));
  return { exercises, links, accessories };
}

export const seed = readSeed();
