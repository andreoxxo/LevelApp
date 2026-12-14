import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { RunnerView } from '@/features/runner/RunnerView';
import { SetupView } from '@/features/runner/SetupView';
import { useRunStore } from '@/features/runner/store';
import { colors } from '@/theme/tokens';

/** Hasta que el estado guardado se lee de almacenamiento (RNF-08), no se sabe si hay una ejecución en curso. */
function useRunHydrated() {
  const [hydrated, setHydrated] = useState(() => useRunStore.persist.hasHydrated());
  useEffect(() => {
    const unsub = useRunStore.persist.onFinishHydration(() => setHydrated(true));
    setHydrated(useRunStore.persist.hasHydrated());
    return unsub;
  }, []);
  return hydrated;
}

/** Ejecución guiada del WOD (RF-60…69). `/w/demo/run` corre el fixture del 24 de octubre. */
export default function RunScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { session, loading } = useAuth();
  const router = useRouter();
  const hydrated = useRunHydrated();
  const run = useRunStore((s) => s.run);

  if (loading || !hydrated) {
    return (
      <View className="flex-1 items-center justify-center bg-primate-bg">
        <ActivityIndicator color={colors.yellow} />
      </View>
    );
  }
  // El enlace es abierto, pero para ejecutar hay que iniciar sesión (RF-41).
  if (!session) return <Redirect href={{ pathname: '/login', params: { next: `/w/${slug}/run` } }} />;

  if (run && run.slug === slug) return <RunnerView onExit={() => router.replace('/')} />;
  return <SetupView slug={slug} />;
}
