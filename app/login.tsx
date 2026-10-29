import * as Linking from 'expo-linking';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { safeNext } from '@/features/auth/routes';
import { missingEnv } from '@/lib/env';
import { supabase } from '@/lib/supabase';

export default function Login() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signIn = async () => {
    setBusy(true);
    setError(null);
    // En web, createURL devuelve <origin>/auth/callback (docs/02 §5). La query se arma a mano
    // porque `queryParams` de expo-linking codifica dos veces en web.
    const redirectTo = `${Linking.createURL('/auth/callback')}?next=${encodeURIComponent(safeNext(next))}`;
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo },
    });
    // Si no hay error, el navegador ya va camino a Google.
    if (oauthError) {
      setError(oauthError.message);
      setBusy(false);
    }
  };

  return (
    <View className="flex-1 items-center justify-center bg-zinc-950 px-6">
      <View className="w-full max-w-sm gap-8">
        <View className="gap-2">
          <Text className="text-4xl font-black text-lime-400">WOD Builder</Text>
          <Text className="text-base text-zinc-400">Arma tu WOD y ejecútalo guiado por el temporizador.</Text>
        </View>

        {missingEnv.length > 0 && (
          <View className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3">
            <Text className="text-sm text-amber-300">
              Falta configurar en .env: {missingEnv.join(', ')}. Copia .env.example y reinicia el servidor.
            </Text>
          </View>
        )}

        <Pressable
          accessibilityRole="button"
          onPress={signIn}
          disabled={busy}
          className="flex-row items-center justify-center gap-3 rounded-xl bg-white px-5 py-4 active:opacity-80 disabled:opacity-60"
        >
          {busy ? <ActivityIndicator color="#18181b" /> : null}
          <Text className="text-base font-semibold text-zinc-900">Continuar con Google</Text>
        </Pressable>

        {error && <Text className="text-sm text-red-400">No se pudo iniciar sesión: {error}</Text>}
      </View>
    </View>
  );
}
