import '../global.css';

import { QueryClientProvider } from '@tanstack/react-query';
import { Redirect, Stack, useGlobalSearchParams, usePathname, useSegments } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { isPublicRoute, safeNext } from '@/features/auth/routes';
import { queryClient } from '@/lib/queryClient';
import { colors } from '@/theme/tokens';
import { loadBrandFonts } from '@/theme/webFonts';

loadBrandFonts();

function AuthGate() {
  const { session, loading } = useAuth();
  const segments = useSegments();
  const pathname = usePathname();
  const { next } = useGlobalSearchParams<{ next?: string }>();
  const first = segments[0];

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-primate-bg">
        <ActivityIndicator color={colors.yellow} />
      </View>
    );
  }
  if (!session && !isPublicRoute(first)) {
    return <Redirect href={{ pathname: '/login', params: { next: pathname } }} />;
  }
  if (session && first === 'login') {
    return <Redirect href={safeNext(next) as '/'} />;
  }
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AuthGate />
      </AuthProvider>
    </QueryClientProvider>
  );
}
