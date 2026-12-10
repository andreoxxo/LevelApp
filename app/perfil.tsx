import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { Segmented } from '@/components/Segmented';
import { useAuth } from '@/features/auth/AuthProvider';
import { LEVEL_LABELS, SEX_LABELS } from '@/lib/labels';
import { useProfile, useUpdateProfile } from '@/lib/queries';
import { LEVELS, SEXES, profileUpdateSchema } from '@/schemas/profile';
import { colors } from '@/theme/tokens';
import type { Level, Sex } from '@/types/wod';

const sexOptions = SEXES.map((value) => ({ value, label: SEX_LABELS[value] }));
const levelOptions = LEVELS.map((value) => ({
  value,
  label: LEVEL_LABELS[value].short,
  hint: LEVEL_LABELS[value].long !== LEVEL_LABELS[value].short ? LEVEL_LABELS[value].long : undefined,
}));

export default function Perfil() {
  const { session } = useAuth();
  const profile = useProfile();
  const update = useUpdateProfile();

  const [name, setName] = useState('');
  const [sex, setSex] = useState<Sex | null>(null);
  const [level, setLevel] = useState<Level>('fun');
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!profile.data) return;
    setName(profile.data.display_name);
    setSex(profile.data.sex);
    setLevel(profile.data.default_level);
  }, [profile.data]);

  const save = () => {
    setSaved(false);
    const parsed = profileUpdateSchema.safeParse({ display_name: name, sex, default_level: level });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setFormError(issue?.path[0] === 'sex' ? 'Elige tu sexo para calcular el peso prescrito' : (issue?.message ?? 'Revisa los datos'));
      return;
    }
    setFormError(null);
    update.mutate(parsed.data, { onSuccess: () => setSaved(true) });
  };

  if (profile.isPending) {
    return (
      <View className="flex-1 items-center justify-center bg-primate-bg">
        <ActivityIndicator color={colors.yellow} />
      </View>
    );
  }

  if (profile.isError) {
    return (
      <View className="flex-1 items-center justify-center gap-3 bg-primate-bg px-5">
        <Text className="text-center font-sans text-primate-error">No se pudo cargar tu perfil: {profile.error.message}</Text>
        <Pressable onPress={() => profile.refetch()}>
          <Text className="font-sans font-semibold text-primate-yellow">Reintentar</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-primate-bg" contentContainerClassName="items-center px-5 py-10">
      <View className="w-full max-w-md gap-8">
        <View className="flex-row items-center justify-between">
          <Link href="/" className="font-sans text-primate-secondary">
            ← Inicio
          </Link>
          {profile.data.is_coach && <Text className="rounded-chip border border-primate-yellow px-2 py-1 font-sans text-xs font-bold uppercase tracking-wider text-primate-yellow">Coach</Text>}
        </View>

        <View className="flex-row items-center gap-4">
          {profile.data.avatar_url ? (
            <Image source={{ uri: profile.data.avatar_url }} className="h-16 w-16 rounded-full" />
          ) : (
            <View className="h-16 w-16 rounded-full bg-primate-raised" />
          )}
          <View className="flex-1">
            <Text className="font-display text-2xl font-bold text-primate-text">Tu perfil</Text>
            <Text className="font-sans text-sm text-primate-secondary">{session?.user.email}</Text>
          </View>
        </View>

        <View className="gap-2">
          <Text className="font-sans text-sm font-medium text-primate-secondary">Nombre</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Tu nombre"
            placeholderTextColor={colors.muted}
            className="rounded-control border border-primate-border-input bg-primate-surface px-4 py-3 font-sans text-base text-primate-text focus:border-primate-yellow"
          />
        </View>

        <View className="gap-2">
          <Text className="font-sans text-sm font-medium text-primate-secondary">Sexo</Text>
          <Text className="font-sans text-xs text-primate-secondary">Se usa para elegir el peso prescrito (hombre/mujer).</Text>
          <Segmented options={sexOptions} value={sex} onChange={setSex} />
        </View>

        <View className="gap-2">
          <Text className="font-sans text-sm font-medium text-primate-secondary">Nivel por defecto</Text>
          <Text className="font-sans text-xs text-primate-secondary">Puedes cambiarlo en cada WOD.</Text>
          <Segmented options={levelOptions} value={level} onChange={setLevel} />
        </View>

        {formError && <Text className="font-sans text-sm text-primate-error">{formError}</Text>}
        {update.isError && <Text className="font-sans text-sm text-primate-error">No se pudo guardar: {update.error.message}</Text>}
        {saved && !update.isPending && <Text className="font-sans text-sm text-primate-success">Perfil guardado</Text>}

        <Pressable
          accessibilityRole="button"
          onPress={save}
          disabled={update.isPending}
          className="min-h-12 items-center rounded-control bg-primate-yellow px-5 py-4 active:bg-primate-yellow-hover disabled:opacity-40"
        >
          <Text className="font-sans text-sm font-bold uppercase tracking-wider text-primate-on-yellow">{update.isPending ? 'Guardando…' : 'Guardar'}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
