import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { view as clockView, type ClockView } from '@/engine/clock';

import { countdownBeep } from './beeps';
import { signalCountdown, signalCue } from './sounds';
import { useRunStore, type RunCue } from './store';

const FRAME_MS = 100;
const KEEP_AWAKE_TAG = 'primate-run';

/**
 * Bucle de la ejecución. No cuenta ticks: en cada cuadro lee Date.now(), avanza el reloj los
 * pasos vencidos (varios de golpe al volver de segundo plano, con un solo aviso) y deriva la vista.
 */
export function useRunLoop() {
  const run = useRunStore((s) => s.run);
  const tick = useRunStore((s) => s.tick);
  const [now, setNow] = useState(() => Date.now());
  const [flashAt, setFlashAt] = useState<number | null>(null);
  const prevRemaining = useRef<{ stepIndex: number; ms: number | null } | null>(null);

  const emit = (cue: RunCue, at: number) => {
    if (!cue) return;
    signalCue(cue);
    setFlashAt(at);
  };

  useEffect(() => {
    const frame = () => {
      const t = Date.now();
      emit(tick(t), t);
      setNow(t);
    };
    frame();
    const id = setInterval(frame, FRAME_MS);
    // Al volver a primer plano: ponerse al día enseguida (RF-69).
    const sub = AppState.addEventListener('change', (state) => state === 'active' && frame());
    const onVisible = () => typeof document !== 'undefined' && document.visibilityState === 'visible' && frame();
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(id);
      sub.remove();
      if (Platform.OS === 'web' && typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick]);

  const v: ClockView | null = run ? clockView(run.timeline, run.clock, now) : null;

  // Pitidos 3-2-1 al cruzar cada segundo antes de un trabajo (no al volver de segundo plano).
  useEffect(() => {
    if (!run || !v || run.clock.status !== 'running') {
      prevRemaining.current = null;
      return;
    }
    const prev = prevRemaining.current;
    const same = prev && prev.stepIndex === run.clock.stepIndex ? prev.ms : null;
    if (countdownBeep(same, v.stepRemainingMs, v.step, v.next)) signalCountdown();
    prevRemaining.current = { stepIndex: run.clock.stepIndex, ms: v.stepRemainingMs };
  });

  return { run, view: v, now, flashing: flashAt !== null && now - flashAt < 450 };
}

/**
 * Pantalla encendida mientras corre (RF-68). El navegador suelta el Wake Lock al ocultar la
 * pestaña, así que se vuelve a pedir al volver. Devuelve false si no se pudo.
 */
export function useKeepAwakeWhile(active: boolean) {
  const [ok, setOk] = useState(true);
  useEffect(() => {
    if (!active) return;
    const acquire = () =>
      activateKeepAwakeAsync(KEEP_AWAKE_TAG)
        .then(() => setOk(true))
        .catch(() => setOk(false));
    void acquire();
    const onVisible = () => typeof document !== 'undefined' && document.visibilityState === 'visible' && void acquire();
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible);
    return () => {
      if (Platform.OS === 'web' && typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible);
      try {
        void deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
      } catch {
        // Sin Wake Lock activo: nada que soltar.
      }
    };
  }, [active]);
  return ok;
}
