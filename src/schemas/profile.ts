import { z } from 'zod';

import type { Level, Sex } from '@/types/wod';

export const LEVELS = ['sta', 'fun', 'fit', 'eli'] as const satisfies readonly Level[];
export const SEXES = ['m', 'f'] as const satisfies readonly Sex[];

export const levelSchema = z.enum(LEVELS);
export const sexSchema = z.enum(SEXES);

/** Fila de `public.profiles` (supabase/migrations/0001_init.sql). */
export const profileSchema = z.object({
  id: z.string().uuid(),
  display_name: z.string(),
  avatar_url: z.string().nullable(),
  sex: sexSchema.nullable(),
  default_level: levelSchema,
  is_coach: z.boolean(),
});
export type Profile = z.infer<typeof profileSchema>;

/** Campos que el usuario puede editar (RF-03). `is_coach` se fija a mano en la base (RF-04). */
export const profileUpdateSchema = z.object({
  display_name: z.string().trim().min(1, 'Escribe tu nombre'),
  sex: sexSchema,
  default_level: levelSchema,
});
export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;
