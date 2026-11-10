/**
 * Documento WOD — fuente de verdad del modelo de dominio.
 * Se guarda como JSONB en `wods.doc` y se valida con Zod (src/schemas/wod.ts).
 * Ver docs/03-modelo-de-datos.md.
 */

export const SCHEMA_VERSION = 1 as const;

export type Level = 'sta' | 'fun' | 'fit' | 'eli';
export type Sex = 'm' | 'f';
export type WeightUnit = 'kg' | 'lb';

export type Category =
  | 'movilidad_calentamiento'
  | 'fortalecimiento'
  | 'quema_grasa'
  | 'estiramiento'
  | 'tecnica'
  | 'otro';

export type Mechanic =
  | 'tabata'
  | 'amrap'
  | 'for_time'
  | 'chipper'
  | 'emom'
  | 'emom_alt'
  | 'intervals'
  | 'death_by'
  | 'stations'
  | 'strength'
  | 'free';

/** Parámetros por mecánica. Todos los tiempos en segundos. */
export type MechanicParams =
  | { mechanic: 'tabata'; work_s: number; rest_s: number; rounds: number; sets: number; rest_between_sets_s?: number }
  | { mechanic: 'amrap'; duration_s?: number; remaining?: boolean }
  | { mechanic: 'for_time'; cap_s?: number; rounds?: number; remaining?: boolean }
  | { mechanic: 'chipper'; cap_s?: number; remaining?: boolean }
  | { mechanic: 'emom'; every_s: number; rounds: number }
  | { mechanic: 'emom_alt'; every_s: number; rounds: number }
  | { mechanic: 'intervals'; work_s: number; rest_s: number; rounds: number }
  | { mechanic: 'death_by'; every_s: number; start_reps: number; step: number }
  | { mechanic: 'stations'; station_s: number; rounds: number; rest_s?: number }
  | { mechanic: 'strength'; sets: number; rest_s?: number }
  | { mechanic: 'free'; duration_s?: number };

/** Peso hombre/mujer. 115/65 lb → { m: 115, f: 65, unit: 'lb' } */
export type WeightMF = { m: number; f: number; unit: WeightUnit };

export type CountMode = 'total' | 'per_leg' | 'per_side' | 'each_partner';

/** Cómo trabaja la pareja en un ítem. */
export type PartnerMode =
  | 'split' // volumen repartido, trabaja uno a la vez («I go, you go»)
  | 'together' // ambos a la vez (p. ej., correr juntos)
  | 'synchro' // sincronizado
  | 'roles'; // p1/p2 con tareas distintas que rotan

export type Prescription = {
  /** Número fijo, o lista por ronda (escalera 10-8-6-4-4). */
  reps?: number | number[];
  seconds?: number;
  meters?: number;
  calories?: number;
  /** Peso específico de este ítem. Si falta, se usa el peso de barra/mancuerna del nivel del bloque. */
  weight?: WeightMF;
  /** El atleta sube peso en cada ronda y lo registra. */
  increasing_weight?: boolean;
  count?: CountMode;
  implement?: string; // «barra», «mancuerna», «barra o mancuerna»
  notes?: string;
};

export type ExerciseRef = {
  type: 'exercise';
  exercise_id: string; // uuid de la tabla exercises
  exercise_name: string; // copia para lectura estable
};

export type ComplexRef = {
  type: 'complex';
  name: string; // «Clean complex»
  components: Array<ExerciseRef & { reps: number }>;
};

export type Item = {
  id: string;
  movement: ExerciseRef | ComplexRef;
  rx: Prescription;
  /** Alternativas equivalentes: «300 DU o 600 saltos sencillos». */
  alternatives?: Array<{ movement: ExerciseRef; rx: Prescription }>;
  partner?: {
    mode: PartnerMode;
    /** Qué hace quien espera (p. ej., wall sit). */
    waiting?: { movement: ExerciseRef; rx: Prescription };
    /** Para mode 'roles': descripción de cada rol. */
    roles?: { p1: string; p2: string; rotate: boolean };
  };
};

/** Una ronda o tramo. `label` libre: «Entrada», «R1», «Tramo 2». */
export type Round = {
  id: string;
  label?: string;
  /** Repeticiones de esta ronda; para rondas que crecen («R2: 2 rondas + …»). */
  repeat?: number;
  items: Item[];
};

export type Part = {
  id: string;
  label?: string; // «Buy-in», «AMRAP tiempo restante»
  params: MechanicParams;
  /**
   * Para tabata con ejercicio distinto por set (r1..r4): un Round por set.
   * Para el resto: rondas/tramos en orden. Si la mecánica repite (AMRAP, EMOM), se repite el ciclo de rondas.
   */
  rounds: Round[];
};

/**
 * Ajustes por nivel definidos a nivel de bloque.
 * El peso depende del nivel y del ejercicio (thruster liviano por muchas reps, complex pesado):
 * `weights[item_id]` manda; `barbell`/`dumbbell`/`kettlebell` son el respaldo del bloque.
 */
export type LevelAdjust = {
  barbell?: WeightMF; // respaldo para los ejercicios con barra del bloque sin peso propio
  dumbbell?: WeightMF;
  kettlebell?: WeightMF;
  /** Factor de volumen: 0.5 = «todo a la mitad». */
  volume_factor?: number;
  /** Distancias: meters por item_id. */
  meters?: Record<string, number>;
  /** Reps por item_id. */
  reps?: Record<string, number | number[]>;
  /** Sustituciones: item_id → ejercicio. */
  substitutions?: Record<string, { movement: ExerciseRef; rx?: Prescription }>;
  /** Peso específico por item_id (cuando no es el mismo para todas las barras). */
  weights?: Record<string, WeightMF>;
  notes?: string;
};

export type Block = {
  id: string;
  category: Category;
  name: string; // «PWR abs + calentamiento»
  /** Tiempo asignado por el coach (suma para la duración total). */
  duration_s?: number;
  /** Tope de tiempo del bloque; las partes con `remaining` usan lo que sobre. */
  cap_s?: number;
  /**
   * Pausa que el coach agrega al terminar este bloque, antes del siguiente (RF-32).
   * Si falta, la ejecución espera a que el atleta pulse «Empezar bloque X».
   */
  rest_after_s?: number;
  mode: 'individual' | 'pairs';
  parts: Part[];
  levels?: Partial<Record<Level, LevelAdjust>>;
  notes?: string;
};

export type WodDoc = {
  schemaVersion: typeof SCHEMA_VERSION;
  name: string;
  date?: string; // ISO yyyy-mm-dd
  program?: string; // «pwr:training»
  blocks: Block[];
  /** Accesorios agregados o quitados a mano por el coach (slugs de accessories). */
  accessories_override?: { add: string[]; remove: string[] };
};

/* ---------- Sesión (ejecución de un atleta) ---------- */

export type PartResult =
  | { kind: 'rounds'; rounds: number } // AMRAP: solo rondas completas
  | { kind: 'time'; ms: number } // For Time terminado antes del cap
  | { kind: 'capped' } // llegó al cap
  | { kind: 'death_by'; last_full_minute: number }
  | { kind: 'none' };

export type SessionResultDoc = {
  level: Level;
  parts: Array<{ block_id: string; part_id: string; result: PartResult }>;
  notes?: string;
};
