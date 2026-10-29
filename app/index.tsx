import { Link } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { LEVEL_LABELS } from '@/lib/labels';
import { useProfile } from '@/lib/queries';
import { supabase } from '@/lib/supabase';

/** Inicio provisional de M0. «Mis WODs» y últimas sesiones llegan en M3–M4. */
export default function Home() {
  const profile = useProfile();
  const incomplete = profile.data && profile.data.sex === null;

  return (
    <View className="flex-1 items-center bg-zinc-950 px-6 py-10">
      <View className="w-full max-w-md gap-6">
        <Text className="text-3xl font-black text-lime-400">WOD Builder</Text>
        {profile.data && (
          <Text className="text-lg text-zinc-200">
            Hola, {profile.data.display_name || 'atleta'} · nivel {LEVEL_LABELS[profile.data.default_level].short}
          </Text>
        )}
        {profile.isError && <Text className="text-red-400">No se pudo cargar tu perfil: {profile.error.message}</Text>}

        {incomplete && (
          <Link href="/perfil" asChild>
            <Pressable className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4">
              <Text className="text-amber-300">Completa tu perfil: indica tu sexo para ver el peso prescrito →</Text>
            </Pressable>
          </Link>
        )}

        <Link href="/perfil" asChild>
          <Pressable className="rounded-xl border border-zinc-700 bg-zinc-900 p-4 active:opacity-80">
            <Text className="text-base font-semibold text-zinc-100">Mi perfil</Text>
          </Pressable>
        </Link>

        <Pressable onPress={() => supabase.auth.signOut()} className="py-2">
          <Text className="text-zinc-500">Cerrar sesión</Text>
        </Pressable>
      </View>
    </View>
  );
}
