import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import * as clock from '@/engine/clock';
import type { ClockEvent, ClockState } from '@/engine/clock';
import type { Timeline } from '@/engine/types';
import type { Category, Level, Sex } from '@/types/wod';

/** Lo necesario para ejecutar sin volver a pedir el WOD ni el catálogo (sobrevive a una recarga, RNF-08). */
export type RunSetup = {
  slug: string;
  wodName: string;
  level: Level;
  sex: Sex;
  blocks: Array<{ name: string; category: Category }>;
  timeline: Timeline;
};

/** Un toque que llega antes de esto en un paso recién empezado es el segundo de un doble toque. */
export const MIN_STEP_MS_FOR_DONE = 600;

export type ActiveRun = RunSetup & { clock: ClockState };
export type RunCue = ClockEvent['cue'];

type RunStore = {
  run: ActiveRun | null;
  /** Cada acción recibe `now` (Date.now() en la pantalla) y devuelve el aviso a emitir. */
  start: (setup: RunSetup, now: number) => RunCue;
  tick: (now: number) => RunCue;
  /**
   * `expectedStepIndex`: el paso que veía el atleta al tocar. Si ya cambió, o empezó hace menos de
   * MIN_STEP_MS_FOR_DONE, el toque se ignora (doble toque con los dedos sudados).
   */
  done: (now: number, expectedStepIndex?: number) => RunCue;
  skipBlock: (now: number) => RunCue;
  pause: (now: number) => void;
  resume: (now: number) => void;
  exit: () => void;
};

export function createRunStore(storage: StateStorage) {
  return create<RunStore>()(
    persist(
      (set, get) => {
        /** Aplica un evento del reloj; solo escribe (y persiste) si el estado cambió. */
        const apply = (fn: (timeline: Timeline, state: ClockState) => ClockEvent): RunCue => {
          const run = get().run;
          if (!run) return null;
          const event = fn(run.timeline, run.clock);
          if (event.state !== run.clock) set({ run: { ...run, clock: event.state } });
          return event.cue;
        };
        return {
          run: null,
          start: (setup, now) => {
            const event = clock.start(setup.timeline, now);
            set({ run: { ...setup, clock: event.state } });
            return event.cue;
          },
          tick: (now) => apply((t, s) => clock.tick(t, s, now)),
          done: (now, expectedStepIndex) =>
            apply((t, s) => {
              const synced = clock.tick(t, s, now);
              if (expectedStepIndex !== undefined && synced.state.stepIndex !== expectedStepIndex) return synced;
              const inStep = clock.effectiveNow(synced.state, now) - synced.state.stepStartedAt;
              if (expectedStepIndex !== undefined && inStep < MIN_STEP_MS_FOR_DONE) return synced;
              return clock.done(t, s, now);
            }),
          skipBlock: (now) => apply((t, s) => clock.skipBlock(t, s, now)),
          pause: (now) => {
            const run = get().run;
            if (run) set({ run: { ...run, clock: clock.pause(run.clock, now) } });
          },
          resume: (now) => {
            const run = get().run;
            if (run) set({ run: { ...run, clock: clock.resume(run.clock, now) } });
          },
          exit: () => set({ run: null }),
        };
      },
      {
        name: 'primate-run',
        // Subir la versión cuando cambie la forma de Step, Timeline o ClockState: lo guardado se descarta.
        version: 1,
        migrate: () => ({ run: null }),
        storage: createJSONStorage(() => storage),
        partialize: (s) => ({ run: s.run }),
      },
    ),
  );
}

/** Ejecución en curso de la app (AsyncStorage = localStorage en web). */
export const useRunStore = createRunStore(AsyncStorage);
