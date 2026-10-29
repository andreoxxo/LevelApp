import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { Segmented } from '@/components/Segmented';
import { useAuth } from '@/features/auth/AuthProvider';
import { LEVEL_LABELS, SEX_LABELS } from '@/lib/labels';
import { useProfile, useUpdateProfile } from '@/lib/queries';
import { LEVELS, SEXES, profileUpdateSchema } from '@/schemas/profile';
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
      <View className="flex-1 items-center justify-center bg-zinc-950">
        <ActivityIndicator color="#a3e635" />
      </View>
    );
  }

  if (profile.isError) {
    return (
      <View className="flex-1 items-center justify-center gap-3 bg-zinc-950 px-6">
        <Text className="text-center text-red-400">No se pudo cargar tu perfil: {profile.error.message}</Text>
        <Pressable onPress={() => profile.refetch()}>
          <Text className="font-semibold text-lime-400">Reintentar</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-zinc-950" contentContainerClassName="items-center px-6 py-10">
      <View className="w-full max-w-md gap-8">
        <View className="flex-row items-center justify-between">
          <Link href="/" className="text-zinc-400">
            ← Inicio
          </Link>
          {profile.data.is_coach && <Text className="rounded bg-lime-400/15 px-2 py-1 text-xs text-lime-300">Coach</Text>}
        </View>

        <View className="flex-row items-center gap-4">
          {profile.data.avatar_url ? (
            <Image source={{ uri: profile.data.avatar_url }} className="h-16 w-16 rounded-full" />
          ) : (
            <View className="h-16 w-16 rounded-full bg-zinc-800" />
          )}
          <View className="flex-1">
            <Text className="text-2xl font-bold text-zinc-100">Tu perfil</Text>
            <Text className="text-sm text-zinc-500">{session?.user.email}</Text>
          </View>
        </View>

        <View className="gap-2">
          <Text className="text-sm font-medium text-zinc-300">Nombre</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Tu nombre"
            placeholderTextColor="#71717a"
            className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3 text-base text-zinc-100"
          />
        </View>

        <View className="gap-2">
          <Text className="text-sm font-medium text-zinc-300">Sexo</Text>
          <Text className="text-xs text-zinc-500">Se usa para elegir el peso prescrito (hombre/mujer).</Text>
          <Segmented options={sexOptions} value={sex} onChange={setSex} />
        </View>

        <View className="gap-2">
          <Text className="text-sm font-medium text-zinc-300">Nivel por defecto</Text>
          <Text className="text-xs text-zinc-500">Puedes cambiarlo en cada WOD.</Text>
          <Segmented options={levelOptions} value={level} onChange={setLevel} />
        </View>

        {formError && <Text className="text-sm text-red-400">{formError}</Text>}
        {update.isError && <Text className="text-sm text-red-400">No se pudo guardar: {update.error.message}</Text>}
        {saved && !update.isPending && <Text className="text-sm text-lime-400">Perfil guardado</Text>}

        <Pressable
          accessibilityRole="button"
          onPress={save}
          disabled={update.isPending}
          className="items-center rounded-xl bg-lime-400 py-4 active:opacity-80 disabled:opacity-60"
        >
          <Text className="text-base font-bold text-zinc-950">{update.isPending ? 'Guardando…' : 'Guardar'}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
