import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

import { env } from './env';

/**
 * Cliente de Supabase. En web, AsyncStorage usa localStorage; en nativo (después)
 * usará el almacenamiento del dispositivo sin cambiar este archivo.
 * PKCE + detectSessionInUrl: /auth/callback recibe `?code=` y el cliente lo canjea.
 */
export const supabase = createClient(
  env.supabaseUrl || 'http://localhost:54321',
  env.supabaseAnonKey || 'missing-anon-key',
  {
    auth: {
      storage: AsyncStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
    },
  },
);
