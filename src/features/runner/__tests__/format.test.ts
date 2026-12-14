import type { ResolvedItem } from '@/engine/types';

import { formatClock, formatItem } from '../format';

const exercise = (name: string) => ({ type: 'exercise' as const, exercise_id: name.toLowerCase(), exercise_name: name });
const item = (over: Partial<ResolvedItem>): ResolvedItem => ({
  id: 'i',
  movement: exercise('Thruster'),
  substituted: false,
  rx: {},
  weight: null,
  alternatives: [],
  ...over,
});

describe('formatClock', () => {
  it('muestra minutos y segundos con dos cifras', () => {
    expect(formatClock(65_000, 'up')).toBe('1:05');
    expect(formatClock(0, 'up')).toBe('0:00');
  });
  it('redondea hacia abajo al contar hacia arriba y hacia arriba al contar hacia atrás', () => {
    expect(formatClock(19_200, 'up')).toBe('0:19');
    expect(formatClock(19_200, 'down')).toBe('0:20');
  });
  it('agrega horas cuando pasa de 60 min', () => {
    expect(formatClock(3_723_000, 'up')).toBe('1:02:03');
  });
});

describe('formatItem', () => {
  it('nombre, reps, peso y forma de contar', () => {
    const f = formatItem(item({ rx: { reps: 20, count: 'total' }, weight: { value: 75, unit: 'lb', source: 'level_item' } }));
    expect(f.name).toBe('Thruster');
    expect(f.detail).toBe('20 reps · 75 lb · en total');
  });
  it('escalera, segundos, metros y calorías', () => {
    expect(formatItem(item({ rx: { reps: [10, 8, 6] } })).detail).toBe('10-8-6 reps');
    expect(formatItem(item({ rx: { seconds: 30 } })).detail).toBe('30 s');
    expect(formatItem(item({ rx: { meters: 1000 } })).detail).toBe('1000 m');
    expect(formatItem(item({ rx: { calories: 15 } })).detail).toBe('15 cal');
  });
  it('complex con sus componentes', () => {
    const f = formatItem(
      item({
        movement: {
          type: 'complex',
          name: 'Clean complex',
          components: [
            { ...exercise('Hang power clean'), reps: 3 },
            { ...exercise('Front squat'), reps: 2 },
          ],
        },
        rx: { reps: 30 },
      }),
    );
    expect(f.name).toBe('Clean complex');
    expect(f.components).toBe('3 Hang power clean + 2 Front squat');
  });
  it('alternativas, notas y modo de pareja', () => {
    const f = formatItem(
      item({
        movement: exercise('Double unders'),
        rx: { reps: 300, notes: 'Sin parar' },
        alternatives: [{ movement: exercise('Single unders'), rx: { reps: 600 } }],
        partner: { mode: 'split' },
      }),
    );
    expect(f.alternatives).toEqual(['600 reps Single unders']);
    expect(f.notes).toBe('Sin parar');
    expect(f.partner).toBe('Repartido: uno a la vez');
  });
  it('roles de pareja', () => {
    const f = formatItem(item({ partner: { mode: 'roles', roles: { p1: '5 con barra', p2: '5 con mancuerna', rotate: true } } }));
    expect(f.partner).toBe('P1: 5 con barra · P2: 5 con mancuerna (rotan)');
  });
});
