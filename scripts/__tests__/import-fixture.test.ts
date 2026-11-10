/** @jest-environment node */
import { loadFixtureWod } from '@/test-utils/fixtures';

import { collectExerciseIds, replaceExerciseIds } from '../import-fixture';

describe('import-fixture', () => {
  const wod = loadFixtureWod();
  const slugs = collectExerciseIds(wod);

  it('encuentra los ejercicios de ítems, complex, alternativas y sustituciones', () => {
    expect(slugs.size).toBe(19);
    for (const slug of ['front-squat', 'single-unders', 'ball-clean', 'row', 'supinated-ring-row']) expect(slugs.has(slug)).toBe(true);
  });

  it('cambia cada slug por su uuid sin tocar el original', () => {
    const map = Object.fromEntries([...slugs].map((s, i) => [s, `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`]));
    const out = replaceExerciseIds(wod, map);
    expect([...collectExerciseIds(out)].every((id) => id.startsWith('00000000-'))).toBe(true);
    expect(collectExerciseIds(wod)).toEqual(slugs);
  });

  it('falla si un ejercicio no existe en la biblioteca', () => {
    expect(() => replaceExerciseIds(wod, {})).toThrow(/no existen en la biblioteca: .*thruster/);
  });
});
