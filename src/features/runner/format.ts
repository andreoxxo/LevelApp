import type { ResolvedItem } from '@/engine/types';
import type { CountMode, PartnerMode, Prescription } from '@/types/wod';

/** «1:05», «1:02:03». Hacia atrás redondea hacia arriba (0:20 hasta que de verdad queden 19 s). */
export function formatClock(ms: number, direction: 'up' | 'down'): string {
  const total = Math.max(0, direction === 'down' ? Math.ceil(ms / 1000) : Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

const COUNT_LABELS: Record<CountMode, string> = {
  total: 'en total',
  per_leg: 'por pierna',
  per_side: 'por lado',
  each_partner: 'c/u',
};

const PARTNER_LABELS: Record<Exclude<PartnerMode, 'roles'>, string> = {
  split: 'Repartido: uno a la vez',
  together: 'Juntos',
  synchro: 'Sincronizado',
};

function rxParts(rx: Omit<Prescription, 'weight'>): string[] {
  const parts: string[] = [];
  if (rx.reps !== undefined) parts.push(`${Array.isArray(rx.reps) ? rx.reps.join('-') : rx.reps} reps`);
  if (rx.seconds !== undefined) parts.push(`${rx.seconds} s`);
  if (rx.meters !== undefined) parts.push(`${rx.meters} m`);
  if (rx.calories !== undefined) parts.push(`${rx.calories} cal`);
  return parts;
}

export type FormattedItem = {
  name: string;
  /** «20 reps · 75 lb · en total» */
  detail: string;
  /** Complex: «3 Hang power clean + 2 Front squat + 1 Power clean». */
  components: string | null;
  alternatives: string[];
  notes: string | null;
  partner: string | null;
};

/** Ítem resuelto → textos para la pantalla de ejecución. */
export function formatItem(item: ResolvedItem): FormattedItem {
  const { movement, rx, weight } = item;
  const detail = rxParts(rx);
  if (weight) detail.push(`${weight.value} ${weight.unit}`);
  if (rx.count) detail.push(COUNT_LABELS[rx.count]);

  let partner: string | null = null;
  if (item.partner) {
    const { mode, roles } = item.partner;
    partner =
      mode === 'roles'
        ? roles
          ? `P1: ${roles.p1} · P2: ${roles.p2}${roles.rotate ? ' (rotan)' : ''}`
          : 'Roles P1/P2'
        : PARTNER_LABELS[mode];
  }

  return {
    name: movement.type === 'complex' ? movement.name : movement.exercise_name,
    detail: detail.join(' · '),
    components: movement.type === 'complex' ? movement.components.map((c) => `${c.reps} ${c.exercise_name}`).join(' + ') : null,
    alternatives: item.alternatives.map((alt) => [...rxParts(alt.rx), alt.movement.exercise_name].join(' ')),
    notes: rx.notes ?? null,
    partner,
  };
}
