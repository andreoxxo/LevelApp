import type { Category, Level, Sex } from '@/types/wod';

/** Glosario (CLAUDE.md): STA, FUN (Functional), FIT (Fitness), ELI (Elite). El significado de STA está pendiente (docs/01 §8). */
export const LEVEL_LABELS: Record<Level, { short: string; long: string }> = {
  sta: { short: 'STA', long: 'STA' },
  fun: { short: 'FUN', long: 'Functional' },
  fit: { short: 'FIT', long: 'Fitness' },
  eli: { short: 'ELI', long: 'Elite' },
};

export const SEX_LABELS: Record<Sex, string> = { m: 'Hombre', f: 'Mujer' };

export const CATEGORY_LABELS: Record<Category, string> = {
  movilidad_calentamiento: 'Movilidad / calentamiento',
  fortalecimiento: 'Fortalecimiento',
  quema_grasa: 'Quema de grasa',
  estiramiento: 'Estiramiento',
  tecnica: 'Técnica',
  otro: 'Otro',
};
