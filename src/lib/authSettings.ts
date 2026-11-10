import { useQuery } from '@tanstack/react-query';

import { env } from './env';

type AuthSettings = { external: Record<string, boolean>; mailer_autoconfirm: boolean };

/**
 * Proveedores activos en Supabase Auth (endpoint público /auth/v1/settings).
 * Sirve para mostrar «Continuar con Google» solo cuando el proveedor está configurado.
 */
export function useAuthSettings() {
  return useQuery({
    queryKey: ['auth-settings'],
    staleTime: 5 * 60_000,
    enabled: Boolean(env.supabaseUrl && env.supabaseAnonKey),
    queryFn: async (): Promise<AuthSettings> => {
      const res = await fetch(`${env.supabaseUrl}/auth/v1/settings`, { headers: { apikey: env.supabaseAnonKey } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    },
  });
}
