import type { WeightUnit } from '@/types/wod';

/**
 * Variables de entorno públicas (docs/02-arquitectura.md §6).
 * Expo solo inyecta `process.env.EXPO_PUBLIC_*` cuando se leen de forma literal,
 * por eso cada una se accede por su nombre completo.
 */
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
const rawWeightUnit = process.env.EXPO_PUBLIC_DEFAULT_WEIGHT_UNIT;
const appUrl = process.env.EXPO_PUBLIC_APP_URL ?? '';

const isWeightUnit = (value: unknown): value is WeightUnit => value === 'kg' || value === 'lb';

export const env = {
  supabaseUrl,
  supabaseAnonKey,
  /** RNF-05. Si falta o no es válida, `missingEnv` lo reporta; 'kg' es solo un valor de respaldo. */
  defaultWeightUnit: isWeightUnit(rawWeightUnit) ? rawWeightUnit : ('kg' as WeightUnit),
  appUrl,
};

/** Nombres de las variables obligatorias que faltan o no son válidas en `.env`. */
export const missingEnv: string[] = [
  !supabaseUrl && 'EXPO_PUBLIC_SUPABASE_URL',
  !supabaseAnonKey && 'EXPO_PUBLIC_SUPABASE_ANON_KEY',
  !isWeightUnit(rawWeightUnit) && 'EXPO_PUBLIC_DEFAULT_WEIGHT_UNIT',
].filter((name): name is string => Boolean(name));
