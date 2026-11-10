import { z } from 'zod';

import {
  SCHEMA_VERSION,
  type Block,
  type Item,
  type LevelAdjust,
  type MechanicParams,
  type Part,
  type Prescription,
  type Round,
  type SessionResultDoc,
  type WodDoc,
} from '@/types/wod';

import { levelSchema, sexSchema } from './profile';

/**
 * Zod equivalente a src/types/wod.ts. Se valida antes de cada escritura de `wods.doc`.
 * Las aserciones `Same<…>` del final hacen fallar `tsc` si el esquema y los tipos se separan.
 * `z.object` descarta claves desconocidas (p. ej. `$comment` de los fixtures).
 */

const seconds = z.number().int().nonnegative();
const positiveInt = z.number().int().positive();

export const weightUnitSchema = z.enum(['kg', 'lb']);
export const weightMFSchema = z.object({ m: z.number().nonnegative(), f: z.number().nonnegative(), unit: weightUnitSchema });

export const categorySchema = z.enum([
  'movilidad_calentamiento',
  'fortalecimiento',
  'quema_grasa',
  'estiramiento',
  'tecnica',
  'otro',
]);

export const mechanicParamsSchema = z.discriminatedUnion('mechanic', [
  z.object({
    mechanic: z.literal('tabata'),
    work_s: positiveInt,
    rest_s: seconds,
    rounds: positiveInt,
    sets: positiveInt,
    rest_between_sets_s: seconds.optional(),
  }),
  z.object({ mechanic: z.literal('amrap'), duration_s: positiveInt.optional(), remaining: z.boolean().optional() }),
  z.object({
    mechanic: z.literal('for_time'),
    cap_s: positiveInt.optional(),
    rounds: positiveInt.optional(),
    remaining: z.boolean().optional(),
  }),
  z.object({ mechanic: z.literal('chipper'), cap_s: positiveInt.optional(), remaining: z.boolean().optional() }),
  z.object({ mechanic: z.literal('emom'), every_s: positiveInt, rounds: positiveInt }),
  z.object({ mechanic: z.literal('emom_alt'), every_s: positiveInt, rounds: positiveInt }),
  z.object({ mechanic: z.literal('intervals'), work_s: positiveInt, rest_s: seconds, rounds: positiveInt }),
  z.object({ mechanic: z.literal('death_by'), every_s: positiveInt, start_reps: positiveInt, step: positiveInt }),
  z.object({ mechanic: z.literal('stations'), station_s: positiveInt, rounds: positiveInt, rest_s: seconds.optional() }),
  z.object({ mechanic: z.literal('strength'), sets: positiveInt, rest_s: seconds.optional() }),
  z.object({ mechanic: z.literal('free'), duration_s: positiveInt.optional() }),
]);

export const prescriptionSchema = z.object({
  reps: z.union([positiveInt, z.array(positiveInt).min(1)]).optional(),
  seconds: positiveInt.optional(),
  meters: positiveInt.optional(),
  calories: positiveInt.optional(),
  weight: weightMFSchema.optional(),
  increasing_weight: z.boolean().optional(),
  count: z.enum(['total', 'per_leg', 'per_side', 'each_partner']).optional(),
  implement: z.string().optional(),
  notes: z.string().optional(),
});

export const exerciseRefSchema = z.object({
  type: z.literal('exercise'),
  exercise_id: z.string().min(1),
  exercise_name: z.string().min(1),
});

export const complexRefSchema = z.object({
  type: z.literal('complex'),
  name: z.string().min(1),
  components: z.array(exerciseRefSchema.extend({ reps: positiveInt })).min(1),
});

const movementWithRx = z.object({ movement: exerciseRefSchema, rx: prescriptionSchema });

export const itemSchema = z.object({
  id: z.string().min(1),
  movement: z.discriminatedUnion('type', [exerciseRefSchema, complexRefSchema]),
  rx: prescriptionSchema,
  alternatives: z.array(movementWithRx).optional(),
  partner: z
    .object({
      mode: z.enum(['split', 'together', 'synchro', 'roles']),
      waiting: movementWithRx.optional(),
      roles: z.object({ p1: z.string(), p2: z.string(), rotate: z.boolean() }).optional(),
    })
    .optional(),
});

export const roundSchema = z.object({
  id: z.string().min(1),
  label: z.string().optional(),
  repeat: positiveInt.optional(),
  items: z.array(itemSchema),
});

export const partSchema = z.object({
  id: z.string().min(1),
  label: z.string().optional(),
  params: mechanicParamsSchema,
  rounds: z.array(roundSchema),
});

export const levelAdjustSchema = z.object({
  barbell: weightMFSchema.optional(),
  dumbbell: weightMFSchema.optional(),
  kettlebell: weightMFSchema.optional(),
  volume_factor: z.number().positive().optional(),
  meters: z.record(z.string(), positiveInt).optional(),
  reps: z.record(z.string(), z.union([positiveInt, z.array(positiveInt).min(1)])).optional(),
  substitutions: z
    .record(z.string(), z.object({ movement: exerciseRefSchema, rx: prescriptionSchema.optional() }))
    .optional(),
  weights: z.record(z.string(), weightMFSchema).optional(),
  notes: z.string().optional(),
});

export const blockSchema = z.object({
  id: z.string().min(1),
  category: categorySchema,
  name: z.string(),
  duration_s: positiveInt.optional(),
  cap_s: positiveInt.optional(),
  rest_after_s: positiveInt.optional(),
  mode: z.enum(['individual', 'pairs']),
  parts: z.array(partSchema),
  levels: z.partialRecord(levelSchema, levelAdjustSchema).optional(),
  notes: z.string().optional(),
});

export const wodDocSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION),
    name: z.string().min(1),
    date: z.iso.date().optional(),
    program: z.string().optional(),
    blocks: z.array(blockSchema),
    accessories_override: z.object({ add: z.array(z.string()), remove: z.array(z.string()) }).optional(),
  })
  .superRefine((doc, ctx) => {
    // Los ids se usan como claves en levels.* y en los resultados: deben ser únicos en todo el documento.
    const seen = new Set<string>();
    const check = (id: string, path: (string | number)[]) => {
      if (seen.has(id)) ctx.addIssue({ code: 'custom', message: `id repetido: ${id}`, path });
      seen.add(id);
    };
    doc.blocks.forEach((block, b) => {
      check(block.id, ['blocks', b, 'id']);
      block.parts.forEach((part, p) => {
        check(part.id, ['blocks', b, 'parts', p, 'id']);
        part.rounds.forEach((round, r) => {
          check(round.id, ['blocks', b, 'parts', p, 'rounds', r, 'id']);
          round.items.forEach((item, i) => check(item.id, ['blocks', b, 'parts', p, 'rounds', r, 'items', i, 'id']));
        });
      });
    });
  });

export const partResultSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('rounds'), rounds: z.number().int().nonnegative() }),
  z.object({ kind: z.literal('time'), ms: z.number().int().nonnegative() }),
  z.object({ kind: z.literal('capped') }),
  z.object({ kind: z.literal('death_by'), last_full_minute: z.number().int().nonnegative() }),
  z.object({ kind: z.literal('none') }),
]);

export const sessionResultDocSchema = z.object({
  level: levelSchema,
  parts: z.array(z.object({ block_id: z.string(), part_id: z.string(), result: partResultSchema })),
  notes: z.string().optional(),
});

export { sexSchema };

/* ---------- Esquema ≡ tipos (falla en tsc si divergen) ---------- */

/** Vuelve requeridos todos los campos, en profundidad, para que un opcional faltante de un lado se note. */
type DeepRequired<T> = T extends readonly (infer U)[]
  ? DeepRequired<U>[]
  : T extends object
    ? { [K in keyof T]-?: DeepRequired<T[K]> }
    : T;
type Mutual<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type Same<A, B> = Mutual<DeepRequired<A>, DeepRequired<B>>;
const assertSame = <T extends true>(_: T) => undefined;

assertSame<Same<z.infer<typeof prescriptionSchema>, Prescription>>(true);
assertSame<Same<z.infer<typeof mechanicParamsSchema>, MechanicParams>>(true);
assertSame<Same<z.infer<typeof itemSchema>, Item>>(true);
assertSame<Same<z.infer<typeof roundSchema>, Round>>(true);
assertSame<Same<z.infer<typeof partSchema>, Part>>(true);
assertSame<Same<z.infer<typeof levelAdjustSchema>, LevelAdjust>>(true);
assertSame<Same<z.infer<typeof blockSchema>, Block>>(true);
assertSame<Same<z.infer<typeof wodDocSchema>, WodDoc>>(true);
assertSame<Same<z.infer<typeof sessionResultDocSchema>, SessionResultDoc>>(true);
