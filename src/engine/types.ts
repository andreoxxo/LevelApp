import type { ComplexRef, ExerciseRef, Item, Prescription, WeightUnit } from '@/types/wod';

/** Lo que el motor necesita saber de cada ejercicio de la biblioteca (tabla `exercises`). */
export type ExerciseInfo = { uses_barbell: boolean; implement: string };
/** Clave: `exercise_id` tal como aparece en el documento (uuid en la base, slug en los fixtures). */
export type ExerciseCatalog = Record<string, ExerciseInfo>;

export type LoadKind = 'barbell' | 'dumbbell' | 'kettlebell';

export type ResolvedWeight = {
  value: number;
  unit: WeightUnit;
  /** De dónde salió: peso del ejercicio en el nivel, `rx.weight`, o respaldo del bloque. */
  source: 'level_item' | 'rx' | LoadKind;
};

/** Ítem con el nivel y el sexo ya aplicados (docs/03 «Resolución por nivel»). */
export type ResolvedItem = {
  id: string;
  movement: ExerciseRef | ComplexRef;
  substituted: boolean;
  /** Prescripción con reps/metros ajustados por nivel y volumen. El peso va aparte. */
  rx: Omit<Prescription, 'weight'>;
  weight: ResolvedWeight | null;
  alternatives: Array<{ movement: ExerciseRef; rx: Omit<Prescription, 'weight'> }>;
  partner?: Item['partner'];
};

/* ---------- Línea de tiempo (docs/02 §4.1) ---------- */

export type StepKind = 'countdown' | 'work' | 'rest' | 'open' | 'transition';
export type Cue = 'start' | 'change' | 'end' | 'none';

export type Step = {
  id: string;
  blockIndex: number;
  /** -1 en la cuenta regresiva y en la transición, que pertenecen al bloque y no a una parte. */
  partIndex: number;
  kind: StepKind;
  label: string;
  items: ResolvedItem[];
  /** null = termina por acción del atleta (Terminé / Siguiente) o por el tope. */
  durationMs: number | null;
  /** Topes que contienen este paso, del más externo al más interno (bloque, parte). */
  capGroupIds: string[];
  /** Parte con `remaining`: dura hasta que se agota el tope que la contiene. */
  untilCapEnd: boolean;
  /** Death By: el paso se repite cada `everyMs` hasta que el atleta pulsa «Fallé». */
  deathBy?: { everyMs: number; startReps: number; step: number };
  /** Aviso al entrar al paso. Los pitidos 3-2-1 los emite la UI con el tiempo restante. */
  cue: Cue;
};

export type Timeline = {
  steps: Step[];
  /** Duración de cada tope, en ms. */
  caps: Record<string, number>;
};
