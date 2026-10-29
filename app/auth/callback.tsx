import { Link, Redirect, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Text, View } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { safeNext } from '@/features/auth/routes';

/**
 * Retorno de Google (web). El cliente de Supabase canjea el `?code=` por sí solo
 * (`detectSessionInUrl` + PKCE); aquí solo se espera la sesión y se redirige.
 */
export default function AuthCallback() {
  const { next, error_description } = useLocalSearchParams<{ next?: string; error_description?: string }>();
  const { session, loading } = useAuth();

  if (session) return <Redirect href={safeNext(next) as '/'} />;

  if (error_description || !loading) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-zinc-950 px-6">
        <Text className="text-center text-base text-red-400">
          No se pudo completar el inicio de sesión{error_description ? `: ${error_description}` : '.'}
        </Text>
        <Link href="/login" className="text-base font-semibold text-lime-400">
          Volver a intentarlo
        </Link>
      </View>
    );
  }

  return (
    <View className="flex-1 items-center justify-center gap-3 bg-zinc-950">
      <ActivityIndicator color="#a3e635" />
      <Text className="text-zinc-400">Iniciando sesión…</Text>
    </View>
  );
}
