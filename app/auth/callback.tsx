import { Link, Redirect, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Text, View } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { safeNext } from '@/features/auth/routes';
import { colors } from '@/theme/tokens';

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
      <View className="flex-1 items-center justify-center gap-4 bg-primate-bg px-5">
        <Text className="text-center font-sans text-base text-primate-error">
          No se pudo completar el inicio de sesión{error_description ? `: ${error_description}` : '.'}
        </Text>
        <Link href="/login" className="font-sans text-base font-semibold text-primate-yellow">
          Volver a intentarlo
        </Link>
      </View>
    );
  }

  return (
    <View className="flex-1 items-center justify-center gap-3 bg-primate-bg">
      <ActivityIndicator color={colors.yellow} />
      <Text className="font-sans text-primate-secondary">Iniciando sesión…</Text>
    </View>
  );
}
