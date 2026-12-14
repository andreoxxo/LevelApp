import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { view as clockView, type ClockView } from '@/engine/clock';

import { beepClock, countdownBeep } from './beeps';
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
  const prevBeep = useRef<{ key: string; ms: number | null } | null>(null);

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

  // Pitidos 3-2-1 al cruzar cada segundo antes de un trabajo, y aviso de inicio en cada minuto
  // de Death By (un solo paso para el motor). El umbral de countdownBeep evita pitar en ráfaga
  // al volver de segundo plano.
  useEffect(() => {
    if (!run || !v || run.clock.status !== 'running') {
      prevBeep.current = null;
      return;
    }
    const current = beepClock(v, run.clock.stepIndex);
    const prev = prevBeep.current;
    if (prev && prev.key !== current.key && v.step?.deathBy && prev.key.startsWith(`${run.clock.stepIndex}:`)) emit('start', now);
    const same = prev && prev.key === current.key ? prev.ms : null;
    if (countdownBeep(same, current.remainingMs, current.beforeWork)) signalCountdown();
    prevBeep.current = { key: current.key, ms: current.remainingMs };
  });

  return { run, view: v, now, emit, flashing: flashAt !== null && now - flashAt < 450 };
}

/**
 * Pantalla encendida mientras corre (RF-68). El navegador suelta el Wake Lock al ocultar la
 * pestaña, así que se vuelve a pedir al volver. Devuelve false si no se pudo.
 */
export function useKeepAwakeWhile(active: boolean) {
  const [ok, setOk] = useState(true);
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    let held = false;
    const release = () => {
      if (!held) return;
      held = false;
      void deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    };
    const acquire = () =>
      activateKeepAwakeAsync(KEEP_AWAKE_TAG)
        .then(() => {
          held = true;
          // Si la pantalla se desmontó mientras llegaba el Wake Lock, soltarlo ya.
          if (cancelled) release();
          else setOk(true);
        })
        .catch(() => !cancelled && setOk(false));
    void acquire();
    const onVisible = () => typeof document !== 'undefined' && document.visibilityState === 'visible' && void acquire();
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      if (Platform.OS === 'web' && typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible);
      release();
    };
  }, [active]);
  return ok;
}
