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
    <View className="flex-1 items-center bg-primate-bg px-5 py-10">
      <View className="w-full max-w-md gap-6">
        <Text className="font-display text-3xl font-extrabold tracking-widest text-primate-yellow">PRIMATE</Text>
        {profile.data && (
          <Text className="font-sans text-lg text-primate-text">
            Hola, {profile.data.display_name || 'atleta'} · nivel {LEVEL_LABELS[profile.data.default_level].short}
          </Text>
        )}
        {profile.isError && <Text className="font-sans text-primate-error">No se pudo cargar tu perfil: {profile.error.message}</Text>}

        {incomplete && (
          <Link href="/perfil" asChild>
            <Pressable className="rounded-card border border-primate-warning/40 bg-primate-warning/10 p-4">
              <Text className="font-sans text-primate-warning">Completa tu perfil: indica tu sexo para ver el peso prescrito →</Text>
            </Pressable>
          </Link>
        )}

        <Link href="/perfil" asChild>
          <Pressable className="rounded-card border border-primate-border bg-primate-surface p-4 active:opacity-80">
            <Text className="font-sans text-base font-semibold text-primate-text">Mi perfil</Text>
          </Pressable>
        </Link>

        <Pressable onPress={() => supabase.auth.signOut()} className="py-2">
          <Text className="font-sans text-primate-secondary">Cerrar sesión</Text>
        </Pressable>
      </View>
    </View>
  );
}
