import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { blockLetter } from '@/engine/compile';
import type { ResolvedItem, Step } from '@/engine/types';
import { CATEGORY_LABELS, LEVEL_LABELS } from '@/lib/labels';

import { ConfirmSheet } from './ConfirmSheet';
import { clockDisplay, phaseOf, primaryAction } from './display';
import { formatClock, formatItem } from './format';
import { PHASE_STYLES } from './phaseStyles';
import { isAudioUnlocked, unlockAudio } from './sounds';
import { useRunStore } from './store';
import { useKeepAwakeWhile, useRunLoop } from './useRunLoop';

const TABULAR = { fontVariant: ['tabular-nums' as const] };

/** Ejecución guiada (RF-60…69). Diseñada para celular en vertical. */
export function RunnerView({ onExit }: { onExit: () => void }) {
  const { run, view, emit, flashing } = useRunLoop();
  const { done, skipBlock, pause, resume, exit } = useRunStore.getState();
  const [confirm, setConfirm] = useState<'exit' | 'skip' | null>(null);
  const [audioOn, setAudioOn] = useState(isAudioUnlocked);
  // Encendida también en pausa: el atleta vuelve a la barra y la pantalla sigue ahí (RF-68).
  const keptAwake = useKeepAwakeWhile(run !== null && run.clock.status !== 'finished');

  if (!run || !view) return null;
  const status = run.clock.status;
  const step = view.step;
  const phase = phaseOf(status, step);
  const style = PHASE_STYLES[phase];

  if (status === 'finished' || !step) {
    return (
      <View className="flex-1 items-center justify-center gap-6 bg-primate-bg px-5">
        <Text className={`font-display text-4xl font-extrabold tracking-widest ${style.text}`}>¡WOD TERMINADO!</Text>
        <Text className="font-sans text-lg text-primate-secondary">{run.wodName}</Text>
        <Text className="font-display font-bold text-primate-text" style={[TABULAR, { fontSize: 64 }]}>
          {formatClock(view.totalElapsedMs, 'up')}
        </Text>
        <Text className="font-sans text-primate-secondary">Tiempo total. El registro de resultados llega pronto.</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            onExit();
            exit();
          }}
          className="min-h-16 w-full max-w-md items-center justify-center rounded-control bg-primate-yellow"
        >
          <Text className="font-sans text-xl font-bold text-primate-on-yellow">Volver al inicio</Text>
        </Pressable>
      </View>
    );
  }

  const block = run.blocks[step.blockIndex];
  const letter = blockLetter(step.blockIndex);
  const nextBlockLetter = blockLetter(step.kind === 'transition' ? step.blockIndex : step.blockIndex + 1);
  const clock = clockDisplay(view);
  const action = primaryAction(step, view.next, nextBlockLetter);
  // En la transición el botón principal ya lleva al bloque siguiente.
  const hasNextBlock = step.kind !== 'transition' && run.timeline.steps.some((s) => s.blockIndex > step.blockIndex);
  const now = () => Date.now();
  const bigClock =
    phase === 'countdown' ? String(Math.max(0, Math.ceil(clock.ms / 1000))) : formatClock(clock.ms, clock.direction);

  return (
    <View className="flex-1 bg-primate-bg">
      {flashing && <View pointerEvents="none" className={`absolute inset-0 ${style.flash}`} />}
      <ScrollView contentContainerClassName="min-h-full w-full max-w-md self-center gap-4 px-4 pb-6 pt-4">
        {/* Bloque y categoría */}
        <View className="flex-row items-center gap-3">
          <View className="h-12 w-12 items-center justify-center rounded-control bg-primate-raised">
            <Text className="font-display text-2xl font-extrabold text-primate-yellow">{letter}</Text>
          </View>
          <View className="flex-1">
            <Text className="font-sans text-xs font-semibold uppercase tracking-widest text-primate-secondary" numberOfLines={1}>
              {block ? CATEGORY_LABELS[block.category] : ''} · {LEVEL_LABELS[run.level].short}
            </Text>
            <Text className="font-display text-lg font-bold text-primate-text" numberOfLines={1}>
              {block?.name}
            </Text>
          </View>
        </View>

        {/* Fase y paso */}
        <View className="flex-row flex-wrap items-center gap-2">
          <View className={`rounded-chip px-3 py-1 ${style.bg}`}>
            <Text className="font-sans text-sm font-extrabold tracking-widest text-primate-on-yellow">{style.word}</Text>
          </View>
          <Text className="flex-1 font-sans text-base font-semibold text-primate-text">{step.label}</Text>
        </View>

        {!audioOn && (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              unlockAudio();
              setAudioOn(true);
            }}
            className="rounded-card border border-primate-warning/50 bg-primate-warning/10 p-3"
          >
            <Text className="font-sans text-primate-warning">🔇 Toca aquí para activar el sonido</Text>
          </Pressable>
        )}
        {!keptAwake && (
          <Text className="font-sans text-sm text-primate-warning">Este navegador no puede mantener la pantalla encendida: no la bloquees.</Text>
        )}

        {/* Ejercicio(s) actual(es) */}
        <Exercises step={step} deathByReps={view.deathBy?.reps ?? null} />

        {/* Cronómetro */}
        <View className="items-center">
          <Text
            accessibilityRole="timer"
            className={`font-display font-extrabold ${style.text}`}
            style={[TABULAR, { fontSize: phase === 'countdown' ? 140 : 104, lineHeight: phase === 'countdown' ? 150 : 112 }]}
          >
            {bigClock}
          </Text>
          <View className="h-3 w-full overflow-hidden rounded-full bg-primate-raised">
            {clock.progress !== null && <View className={`h-full ${style.bg}`} style={{ width: `${clock.progress * 100}%` }} />}
          </View>
          <View className="mt-2 w-full flex-row justify-between">
            <Text className="font-sans text-sm text-primate-secondary" style={TABULAR}>
              Total {formatClock(view.totalElapsedMs, 'up')}
            </Text>
            {clock.capRemainingMs !== null && (
              <Text className="font-sans text-sm font-semibold text-primate-text" style={TABULAR}>
                Tope: quedan {formatClock(clock.capRemainingMs, 'down')}
              </Text>
            )}
            {view.deathBy && (
              <Text className="font-sans text-sm text-primate-text" style={TABULAR}>
                Minuto {view.deathBy.minute + 1} · próximo en {formatClock(view.deathBy.msToNextMinute, 'down')}
              </Text>
            )}
          </View>
        </View>

        {/* Lo que sigue */}
        <NextCard next={view.next} />

        {/* Controles */}
        <View className="mt-auto gap-3">
          {action && status === 'running' && (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                const t = now();
                emit(done(t, run.clock.stepIndex), t);
              }}
              className="min-h-20 items-center justify-center rounded-control bg-primate-yellow active:bg-primate-yellow-hover"
            >
              <Text className="font-display text-2xl font-extrabold text-primate-on-yellow">{action}</Text>
            </Pressable>
          )}
          <View className="flex-row gap-3">
            <Pressable
              accessibilityRole="button"
              onPress={() => (status === 'paused' ? resume(now()) : pause(now()))}
              className={`min-h-16 flex-1 items-center justify-center rounded-control border-2 ${
                status === 'paused' ? 'border-primate-yellow bg-primate-yellow' : 'border-primate-border-strong'
              }`}
            >
              <Text className={`font-sans text-xl font-bold ${status === 'paused' ? 'text-primate-on-yellow' : 'text-primate-text'}`}>
                {status === 'paused' ? '▶ Reanudar' : '❚❚ Pausa'}
              </Text>
            </Pressable>
            {hasNextBlock && (
              <Pressable
                accessibilityRole="button"
                onPress={() => setConfirm('skip')}
                className="min-h-16 flex-1 items-center justify-center rounded-control border-2 border-primate-border-strong"
              >
                <Text className="font-sans text-lg font-semibold text-primate-text">Saltar bloque</Text>
              </Pressable>
            )}
          </View>
          <Pressable accessibilityRole="button" onPress={() => setConfirm('exit')} className="min-h-12 items-center justify-center">
            <Text className="font-sans text-base font-semibold text-primate-secondary">Salir</Text>
          </Pressable>
        </View>
      </ScrollView>

      <ConfirmSheet
        visible={confirm === 'skip'}
        title={`¿Saltar al bloque ${blockLetter(step.blockIndex + 1)}?`}
        body="Se cierra lo que queda de este bloque y arranca la cuenta regresiva del siguiente."
        confirmLabel="Saltar bloque"
        onConfirm={() => {
          setConfirm(null);
          const t = now();
          emit(skipBlock(t), t);
        }}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmSheet
        visible={confirm === 'exit'}
        title="¿Salir del WOD?"
        body="Se pierde el progreso de esta ejecución."
        confirmLabel="Salir"
        danger
        onConfirm={() => {
          setConfirm(null);
          onExit();
          exit();
        }}
        onCancel={() => setConfirm(null)}
      />
    </View>
  );
}

function Exercises({ step, deathByReps }: { step: Step; deathByReps: number | null }) {
  if (step.items.length === 0) {
    if (step.kind === 'rest') return <Text className="font-display text-4xl font-extrabold text-primate-text">Respira</Text>;
    return null;
  }
  const big = step.items.length === 1;
  return (
    <View className="gap-3">
      {step.items.map((item) => (
        <ItemCard key={item.id} item={item} big={big} deathByReps={deathByReps} />
      ))}
    </View>
  );
}

function ItemCard({ item, big, deathByReps }: { item: ResolvedItem; big: boolean; deathByReps: number | null }) {
  const f = formatItem(item);
  const detail = deathByReps !== null ? `${deathByReps} reps este minuto` : f.detail;
  return (
    <View className="gap-1">
      <Text className={`font-display font-extrabold text-primate-text ${big ? 'text-4xl' : 'text-2xl'}`}>{f.name}</Text>
      {detail ? <Text className={`font-sans font-semibold text-primate-yellow ${big ? 'text-2xl' : 'text-lg'}`}>{detail}</Text> : null}
      {f.components && <Text className="font-sans text-base text-primate-text">{f.components}</Text>}
      {f.alternatives.map((alt) => (
        <Text key={alt} className="font-sans text-base text-primate-secondary">
          o {alt}
        </Text>
      ))}
      {f.partner && <Text className="font-sans text-sm text-primate-secondary">👥 {f.partner}</Text>}
      {f.notes && <Text className="font-sans text-sm italic text-primate-secondary">{f.notes}</Text>}
    </View>
  );
}

function NextCard({ next }: { next: Step | null }) {
  if (!next) {
    return (
      <View className="rounded-card border border-primate-border bg-primate-surface p-4">
        <Text className="font-sans text-base text-primate-secondary">Sigue: fin del WOD</Text>
      </View>
    );
  }
  const first = next.items[0];
  const extra = next.items.length > 1 ? ` +${next.items.length - 1}` : '';
  const seconds = next.durationMs !== null ? ` · ${formatClock(next.durationMs, 'up')}` : '';
  return (
    <View className="gap-1 rounded-card border border-primate-border bg-primate-surface p-4">
      <Text className="font-sans text-xs font-semibold uppercase tracking-widest text-primate-secondary">Sigue</Text>
      <Text className="font-sans text-lg font-semibold text-primate-text">
        {next.label}
        {seconds}
      </Text>
      {first && (
        <Text className="font-sans text-base text-primate-secondary">
          {formatItem(first).name}
          {extra}
        </Text>
      )}
    </View>
  );
}
