import { useQuery } from '@tanstack/react-query';

import type { ExerciseCatalog } from '@/engine/types';
import { supabase } from '@/lib/supabase';
import { wodDocSchema } from '@/schemas/wod';
import type { WodDoc } from '@/types/wod';

import fixture from '../../../fixtures/wod-2026-10-24.json';

/** `/w/demo/run` ejecuta el WOD del 24 de octubre empacado en la app (prueba sin publicar nada). */
export const DEMO_SLUG = 'demo';

/** Todos los `exercise_id` del documento: ítems, complex, alternativas, quien espera y sustituciones. */
export function exerciseIds(doc: WodDoc): string[] {
  const ids = new Set<string>();
  const addMovement = (m: WodDoc['blocks'][number]['parts'][number]['rounds'][number]['items'][number]['movement']) => {
    if (m.type === 'complex') m.components.forEach((c) => ids.add(c.exercise_id));
    else ids.add(m.exercise_id);
  };
  for (const block of doc.blocks) {
    for (const part of block.parts)
      for (const round of part.rounds)
        for (const item of round.items) {
          addMovement(item.movement);
          item.alternatives?.forEach((alt) => ids.add(alt.movement.exercise_id));
          if (item.partner?.waiting) ids.add(item.partner.waiting.movement.exercise_id);
        }
    for (const adjust of Object.values(block.levels ?? {}))
      for (const sub of Object.values(adjust?.substitutions ?? {})) ids.add(sub.movement.exercise_id);
  }
  return [...ids];
}

export type RunnableWod = { slug: string; doc: WodDoc; catalog: ExerciseCatalog };

/** WOD publicado (o el demo) + lo que el motor necesita de cada ejercicio (docs/03 §1). */
export function useRunnableWod(slug: string | undefined) {
  return useQuery({
    queryKey: ['runnable-wod', slug],
    enabled: Boolean(slug),
    staleTime: Infinity,
    queryFn: async (): Promise<RunnableWod> => {
      const isDemo = slug === DEMO_SLUG;
      let doc: WodDoc;
      if (isDemo) {
        doc = wodDocSchema.parse(fixture);
      } else {
        const { data, error } = await supabase.from('wods').select('doc').eq('slug', slug!).maybeSingle();
        if (error) throw error;
        if (!data) throw new Error('No encontramos ese WOD. Revisa el enlace.');
        doc = wodDocSchema.parse(data.doc);
      }
      // En el fixture `exercise_id` es el slug del ejercicio; en la base, su uuid.
      const key = isDemo ? 'slug' : 'id';
      const ids = exerciseIds(doc);
      const { data: rows, error } = await supabase.from('exercises').select('id, slug, uses_barbell, implement').in(key, ids);
      if (error) throw error;
      const catalog: ExerciseCatalog = {};
      for (const row of rows ?? []) catalog[row[key] as string] = { uses_barbell: row.uses_barbell, implement: row.implement };
      return { slug: slug!, doc, catalog };
    },
  });
}
