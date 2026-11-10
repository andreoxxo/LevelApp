/** @jest-environment node */
import { loadFixtureWod, seed } from '@/test-utils/fixtures';
import type { Level, WodDoc } from '@/types/wod';

import { wodAccessories } from '../accessories';

const run = (level: Level, wod: WodDoc = loadFixtureWod()) => {
  const result = wodAccessories({ wod, level, sex: 'm', catalog: seed.exercises, links: seed.links, accessories: seed.accessories });
  return { personal: result.personal.map((a) => a.slug), box: result.box.map((a) => a.slug) };
};

describe('wodAccessories — fixture del 24 oct', () => {
  it('FIT: barra y discos, cuerda, zapatillas, sin duplicados', () => {
    const { personal, box } = run('fit');
    expect(box).toEqual(expect.arrayContaining(['barra-discos', 'mancuernas']));
    expect(box).not.toContain('balon');
    expect(box).not.toContain('maquina-cardio');
    expect(personal).toEqual(expect.arrayContaining(['cuerda-saltar', 'zapatillas-correr', 'calleras', 'magnesio', 'toalla-agua']));
    expect(new Set([...personal, ...box]).size).toBe(personal.length + box.length);
  });

  it('incluye los componentes del complex (front squat → rodilleras, zapatos de halterofilia)', () => {
    expect(run('fit').personal).toEqual(expect.arrayContaining(['rodilleras', 'zapatos-halterofilia']));
  });

  it('STA aplica sustituciones: balón, remo y anillas; ya no pide zapatillas ni calleras', () => {
    const { personal, box } = run('sta');
    expect(box).toEqual(expect.arrayContaining(['balon', 'maquina-cardio', 'anillas']));
    expect(personal).not.toContain('zapatillas-correr');
    expect(personal).not.toContain('calleras');
  });

  it('las alternativas cuentan (single unders → cuerda)', () => {
    const wod = loadFixtureWod();
    const du = wod.blocks[2]!.parts[0]!.rounds[0]!.items[0]!;
    du.movement = { type: 'exercise', exercise_id: 'inch-worm', exercise_name: 'Inch worm' };
    expect(run('fit', wod).personal).toContain('cuerda-saltar');
  });

  it('respeta lo que el coach agrega o quita, pero siempre deja toalla y agua', () => {
    const wod = loadFixtureWod();
    wod.accessories_override = { add: ['cinturon'], remove: ['zapatillas-correr', 'toalla-agua'] };
    const { personal } = run('fit', wod);
    expect(personal).toContain('cinturon');
    expect(personal).not.toContain('zapatillas-correr');
    expect(personal).toContain('toalla-agua');
  });

  it('mantiene el orden de la tabla de accesorios', () => {
    const order = seed.accessories.map((a) => a.slug);
    const { personal } = run('fit');
    expect([...personal].sort((a, b) => order.indexOf(a) - order.indexOf(b))).toEqual(personal);
  });
});
