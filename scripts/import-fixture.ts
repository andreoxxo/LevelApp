/**
 * Importa un WOD de fixtures/ como WOD publicado (docs/04, M1).
 *
 *   npx tsx scripts/import-fixture.ts fixtures/wod-2026-10-24.json --author tu@correo.com
 *   npx tsx scripts/import-fixture.ts fixtures/wod-2026-10-24.json --dry-run
 *
 * Valida con Zod, cambia los slugs de `exercise_id` por los uuid de `exercises`, calcula la
 * duración total e inserta en `wods`. Usa la service role key (salta RLS): solo en tu máquina.
 * Lee EXPO_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY y EXPO_PUBLIC_APP_URL de .env.
 */
import { readFileSync } from 'fs';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { wodDuration } from '@/engine/duration';
import { wodDocSchema } from '@/schemas/wod';
import type { ExerciseRef, WodDoc } from '@/types/wod';

/** Todos los `exercise_id` del documento: ítems, complex, alternativas, quien espera y sustituciones. */
export function collectExerciseIds(doc: WodDoc): Set<string> {
  const ids = new Set<string>();
  forEachExerciseRef(doc, (ref) => ids.add(ref.exercise_id));
  return ids;
}

/** Copia del documento con cada `exercise_id` traducido por `map`. Falla si falta alguno. */
export function replaceExerciseIds(doc: WodDoc, map: Record<string, string>): WodDoc {
  const copy = structuredClone(doc);
  const missing = new Set<string>();
  forEachExerciseRef(copy, (ref) => {
    const id = map[ref.exercise_id];
    if (id) ref.exercise_id = id;
    else missing.add(ref.exercise_id);
  });
  if (missing.size > 0) throw new Error(`Ejercicios que no existen en la biblioteca: ${[...missing].join(', ')}`);
  return copy;
}

function forEachExerciseRef(doc: WodDoc, visit: (ref: ExerciseRef) => void) {
  for (const block of doc.blocks) {
    for (const part of block.parts) {
      for (const round of part.rounds) {
        for (const item of round.items) {
          if (item.movement.type === 'complex') item.movement.components.forEach(visit);
          else visit(item.movement);
          item.alternatives?.forEach((alt) => visit(alt.movement));
          if (item.partner?.waiting) visit(item.partner.waiting.movement);
        }
      }
    }
    for (const adjust of Object.values(block.levels ?? {})) {
      for (const sub of Object.values(adjust.substitutions ?? {})) visit(sub.movement);
    }
  }
}

function parseArgs(argv: string[]) {
  const file = argv.find((a) => !a.startsWith('--'));
  const authorIndex = argv.indexOf('--author');
  return { file, author: authorIndex >= 0 ? argv[authorIndex + 1] : undefined, dryRun: argv.includes('--dry-run') };
}

async function findAuthorId(supabase: SupabaseClient, author: string): Promise<string> {
  if (/^[0-9a-f-]{36}$/i.test(author)) return author;
  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const user = data.users.find((u) => u.email?.toLowerCase() === author.toLowerCase());
    if (user) return user.id;
    if (data.users.length < 200) throw new Error(`No hay un usuario con el correo ${author}. Inicia sesión una vez en la app.`);
  }
}

async function main() {
  const { file, author, dryRun } = parseArgs(process.argv.slice(2));
  if (!file || (!dryRun && !author)) {
    console.error('Uso: npx tsx scripts/import-fixture.ts <fixture.json> --author <correo|uuid> [--dry-run]');
    process.exit(1);
  }

  const doc = wodDocSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
  const duration = wodDuration(doc);
  const slugs = [...collectExerciseIds(doc)].sort();
  console.log(`✓ ${doc.name}: válido. ${doc.blocks.length} bloques, ${Math.round(duration.totalS / 60)} min, ${slugs.length} ejercicios.`);
  if (dryRun) {
    console.log(`  Ejercicios: ${slugs.join(', ')}`);
    return;
  }

  try {
    process.loadEnvFile('.env');
  } catch {
    // Sin .env: se usan las variables del entorno.
  }
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error('Faltan EXPO_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env');
  const supabase = createClient(url, serviceKey, { auth: { persistSession: false } });

  const { data: rows, error } = await supabase.from('exercises').select('id, slug').in('slug', slugs);
  if (error) throw error;
  const map = Object.fromEntries((rows ?? []).map((r: { id: string; slug: string }) => [r.slug, r.id]));
  const finalDoc = wodDocSchema.parse(replaceExerciseIds(doc, map));

  const authorId = await findAuthorId(supabase, author!);
  const { data: wod, error: insertError } = await supabase
    .from('wods')
    .insert({
      author_id: authorId,
      name: finalDoc.name,
      wod_date: finalDoc.date ?? null,
      status: 'published',
      doc: finalDoc,
      total_duration_s: duration.totalS,
      published_at: new Date().toISOString(),
    })
    .select('id, slug')
    .single();
  if (insertError) throw insertError;

  const appUrl = process.env.EXPO_PUBLIC_APP_URL ?? 'http://localhost:8081';
  console.log(`✓ Publicado: ${appUrl}/w/${wod.slug}  (id ${wod.id})`);
}

if (require.main === module) {
  main().catch((err: unknown) => {
    console.error(`✗ ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
}
