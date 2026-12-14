import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';

import { Segmented } from '@/components/Segmented';
import { blockLetter, compile } from '@/engine/compile';
import { wodDuration } from '@/engine/duration';
import { CATEGORY_LABELS, LEVEL_LABELS, SEX_LABELS } from '@/lib/labels';
import { useProfile } from '@/lib/queries';
import { LEVELS, SEXES } from '@/schemas/profile';
import { colors } from '@/theme/tokens';
import type { Level, Sex } from '@/types/wod';

import { useRunnableWod } from './loadWod';
import { signalCue, unlockAudio } from './sounds';
import { useRunStore } from './store';

/** Antes de Iniciar: nivel para este WOD (RF-51), sexo si el perfil no lo tiene, y el toque que desbloquea el audio (RNF-04). */
export function SetupView({ slug }: { slug: string }) {
  const wod = useRunnableWod(slug);
  const profile = useProfile();
  const otherRun = useRunStore((s) => s.run);
  const [level, setLevel] = useState<Level | null>(null);
  const [sex, setSex] = useState<Sex | null>(null);

  if (wod.isPending || profile.isPending) {
    return (
      <View className="flex-1 items-center justify-center bg-primate-bg">
        <ActivityIndicator color={colors.yellow} />
      </View>
    );
  }
  if (wod.isError || profile.isError) {
    return (
      <View className="flex-1 items-center justify-center gap-2 bg-primate-bg px-5">
        <Text className="font-display text-xl font-bold text-primate-text">No se pudo cargar el WOD</Text>
        <Text className="font-sans text-primate-error">{(wod.error ?? profile.error)?.message}</Text>
      </View>
    );
  }

  const { doc, catalog } = wod.data;
  const chosenLevel = level ?? profile.data.default_level;
  const chosenSex = sex ?? profile.data.sex;
  const duration = wodDuration(doc);

  const begin = () => {
    if (!chosenSex) return;
    unlockAudio(); // dentro del gesto: Safari iOS
    const cue = useRunStore.getState().start(
      {
        slug,
        wodName: doc.name,
        level: chosenLevel,
        sex: chosenSex,
        blocks: doc.blocks.map((b) => ({ name: b.name, category: b.category })),
        timeline: compile(doc, chosenLevel, chosenSex, catalog),
      },
      Date.now(),
    );
    signalCue(cue);
  };

  return (
    <ScrollView className="flex-1 bg-primate-bg" contentContainerClassName="w-full max-w-md self-center gap-6 px-5 py-8">
      <View className="gap-1">
        <Text className="font-sans text-xs font-semibold uppercase tracking-widest text-primate-secondary">{doc.date ?? 'WOD'}</Text>
        <Text className="font-display text-3xl font-extrabold text-primate-text">{doc.name}</Text>
        <Text className="font-sans text-primate-secondary">≈ {Math.round(duration.totalS / 60)} min</Text>
      </View>

      <View className="gap-2">
        {doc.blocks.map((block, i) => (
          <View key={block.id} className="flex-row items-center gap-3 rounded-card border border-primate-border bg-primate-surface p-3">
            <Text className="w-6 font-display text-xl font-extrabold text-primate-yellow">{blockLetter(i)}</Text>
            <View className="flex-1">
              <Text className="font-sans font-semibold text-primate-text">{block.name}</Text>
              <Text className="font-sans text-xs text-primate-secondary">{CATEGORY_LABELS[block.category]}</Text>
            </View>
          </View>
        ))}
      </View>

      <View className="gap-2">
        <Text className="font-sans font-semibold text-primate-text">Nivel para este WOD</Text>
        <Segmented options={LEVELS.map((l) => ({ value: l, label: LEVEL_LABELS[l].short }))} value={chosenLevel} onChange={setLevel} />
      </View>

      {!profile.data.sex && (
        <View className="gap-2">
          <Text className="font-sans font-semibold text-primate-text">¿Qué peso prescrito te toca?</Text>
          <Segmented options={SEXES.map((s) => ({ value: s, label: SEX_LABELS[s] }))} value={sex} onChange={setSex} />
          <Text className="font-sans text-xs text-primate-secondary">Puedes guardarlo en tu perfil para no volver a elegirlo.</Text>
        </View>
      )}

      {otherRun && otherRun.slug !== slug && (
        <Text className="font-sans text-sm text-primate-warning">Tienes «{otherRun.wodName}» en curso: al iniciar este WOD se descarta.</Text>
      )}

      <View className="gap-2">
        <Pressable
          accessibilityRole="button"
          disabled={!chosenSex}
          onPress={begin}
          className={`min-h-20 items-center justify-center rounded-control ${chosenSex ? 'bg-primate-yellow active:bg-primate-yellow-hover' : 'bg-primate-raised'}`}
        >
          <Text className={`font-display text-3xl font-extrabold tracking-widest ${chosenSex ? 'text-primate-on-yellow' : 'text-primate-muted'}`}>
            INICIAR
          </Text>
        </Pressable>
        <Text className="text-center font-sans text-sm text-primate-secondary">Sube el volumen: el WOD avisa con pitidos.</Text>
      </View>
    </ScrollView>
  );
}
