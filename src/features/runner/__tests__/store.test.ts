import { compile } from '@/engine/compile';
import { loadFixtureWod, seed } from '@/test-utils/fixtures';

import { createRunStore, type RunSetup } from '../store';

const memoryStorage = () => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
};

const wod = loadFixtureWod();
const setup: RunSetup = {
  slug: 'demo',
  wodName: wod.name,
  level: 'fit',
  sex: 'm',
  blocks: wod.blocks.map((b) => ({ name: b.name, category: b.category })),
  timeline: compile(wod, 'fit', 'm', seed.exercises),
};
const T0 = 1_000_000;

describe('runStore', () => {
  it('Iniciar arranca el reloj en la cuenta regresiva del bloque A', () => {
    const store = createRunStore(memoryStorage());
    const cue = store.getState().start(setup, T0);
    expect(cue).toBe('change');
    expect(store.getState().run?.clock.stepIndex).toBe(0);
    expect(store.getState().run?.slug).toBe('demo');
  });

  it('tick devuelve solo el último aviso tras volver de segundo plano', () => {
    const store = createRunStore(memoryStorage());
    store.getState().start(setup, T0);
    store.getState().done(T0 + 15_000); // termina movilidad
    store.getState().done(T0 + 16_000); // Empezar bloque B
    const before = store.getState().run!.clock.stepIndex;
    // Cuenta de 10 s + trabajo 20 s + descanso 10 s: a los 45 s va en el trabajo 2.
    const cue = store.getState().tick(T0 + 16_000 + 45_000);
    expect(store.getState().run!.clock.stepIndex).toBe(before + 3);
    expect(cue).toBe('start');
  });

  it('tick sin cambios no reescribe el estado', () => {
    const store = createRunStore(memoryStorage());
    store.getState().start(setup, T0);
    const run = store.getState().run;
    expect(store.getState().tick(T0 + 1_000)).toBeNull();
    expect(store.getState().run).toBe(run);
  });

  it('la pausa congela el tiempo y reanudar lo descuenta', () => {
    const store = createRunStore(memoryStorage());
    store.getState().start(setup, T0);
    store.getState().pause(T0 + 2_000);
    store.getState().resume(T0 + 60_000);
    expect(store.getState().tick(T0 + 67_000)).toBeNull(); // 9 s efectivos: sigue en la cuenta
    expect(store.getState().tick(T0 + 68_500)).toBe('start');
  });

  it('Siguiente bloque salta a la cuenta regresiva del bloque B', () => {
    const store = createRunStore(memoryStorage());
    store.getState().start(setup, T0);
    store.getState().skipBlock(T0 + 1_000);
    const step = setup.timeline.steps[store.getState().run!.clock.stepIndex]!;
    expect(step).toMatchObject({ kind: 'countdown', blockIndex: 1 });
  });

  it('persiste la ejecución y la recupera en otro store (recarga)', async () => {
    const storage = memoryStorage();
    const a = createRunStore(storage);
    a.getState().start(setup, T0);
    a.getState().done(T0 + 12_000);
    const b = createRunStore(storage);
    await b.persist.rehydrate();
    expect(b.getState().run?.clock).toEqual(a.getState().run?.clock);
    expect(b.getState().run?.timeline.steps.length).toBe(setup.timeline.steps.length);
  });

  it('un segundo toque sobre un paso que ya cambió se ignora (doble toque)', () => {
    const store = createRunStore(memoryStorage());
    store.getState().start(setup, T0);
    store.getState().done(T0 + 12_000); // termina movilidad (paso 1) → transición
    const at = store.getState().run!.clock.stepIndex;
    expect(store.getState().done(T0 + 12_100, at - 1)).toBeNull();
    expect(store.getState().run!.clock.stepIndex).toBe(at);
    expect(store.getState().done(T0 + 12_800, at)).not.toBeNull();
    expect(store.getState().run!.clock.stepIndex).toBe(at + 1);
  });

  it('ignora el toque si el paso empezó hace menos de 600 ms (doble toque tras repintar)', () => {
    const store = createRunStore(memoryStorage());
    store.getState().start(setup, T0);
    store.getState().done(T0 + 12_000);
    const at = store.getState().run!.clock.stepIndex;
    expect(store.getState().done(T0 + 12_300, at)).toBeNull();
    expect(store.getState().run!.clock.stepIndex).toBe(at);
    expect(store.getState().done(T0 + 12_700, at)).not.toBeNull();
  });

  it('un estado guardado con otra versión se descarta', async () => {
    const storage = memoryStorage();
    storage.setItem('primate-run', JSON.stringify({ state: { run: { slug: 'viejo' } }, version: 0 }));
    const store = createRunStore(storage);
    await store.persist.rehydrate();
    expect(store.getState().run).toBeNull();
  });

  it('Salir borra la ejecución', () => {
    const store = createRunStore(memoryStorage());
    store.getState().start(setup, T0);
    store.getState().exit();
    expect(store.getState().run).toBeNull();
  });
});
