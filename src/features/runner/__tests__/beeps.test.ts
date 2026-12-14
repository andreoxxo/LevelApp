import type { Step } from '@/engine/types';

import { countdownBeep } from '../beeps';

const step = (kind: Step['kind'], durationMs: number | null = 10_000): Step => ({
  id: kind,
  blockIndex: 0,
  partIndex: 0,
  kind,
  label: kind,
  items: [],
  durationMs,
  capGroupIds: [],
  untilCapEnd: false,
  cue: 'none',
});

describe('countdownBeep', () => {
  it('pita 3, 2, 1 en el descanso antes de un trabajo', () => {
    const rest = step('rest');
    const work = step('work');
    expect(countdownBeep(3_100, 2_950, rest, work)).toBe(3);
    expect(countdownBeep(2_050, 1_980, rest, work)).toBe(2);
    expect(countdownBeep(1_010, 990, rest, work)).toBe(1);
  });
  it('no pita si no cruza un segundo', () => {
    expect(countdownBeep(2_900, 2_700, step('rest'), step('work'))).toBeNull();
  });
  it('pita en la cuenta regresiva del bloque', () => {
    expect(countdownBeep(3_050, 2_990, step('countdown'), step('open', null))).toBe(3);
  });
  it('no pita antes de un descanso', () => {
    expect(countdownBeep(3_050, 2_990, step('work'), step('rest'))).toBeNull();
  });
  it('no pita si el salto es grande (volvió de segundo plano)', () => {
    expect(countdownBeep(9_000, 2_500, step('rest'), step('work'))).toBeNull();
  });
  it('no pita sin restante previo', () => {
    expect(countdownBeep(null, 2_500, step('rest'), step('work'))).toBeNull();
  });
});
