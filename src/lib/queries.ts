import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/AuthProvider';
import { profileSchema, profileUpdateSchema, type Profile, type ProfileUpdate } from '@/schemas/profile';

import { supabase } from './supabase';

const PROFILE_COLUMNS = 'id, display_name, avatar_url, sex, default_level, is_coach';

export const profileKey = (userId: string | undefined) => ['profile', userId] as const;

/** Perfil del usuario con sesión. El trigger `on_auth_user_created` crea la fila (docs/02 §5). */
export function useProfile() {
  const { session } = useAuth();
  const userId = session?.user.id;
  return useQuery({
    queryKey: profileKey(userId),
    enabled: Boolean(userId),
    queryFn: async (): Promise<Profile> => {
      const { data, error } = await supabase.from('profiles').select(PROFILE_COLUMNS).eq('id', userId!).single();
      if (error) throw error;
      return profileSchema.parse(data);
    },
  });
}

export function useUpdateProfile() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: ProfileUpdate): Promise<Profile> => {
      if (!userId) throw new Error('No hay sesión');
      const values = profileUpdateSchema.parse(input);
      const { data, error } = await supabase
        .from('profiles')
        .update(values)
        .eq('id', userId)
        .select(PROFILE_COLUMNS)
        .single();
      if (error) throw error;
      return profileSchema.parse(data);
    },
    onSuccess: (profile) => queryClient.setQueryData(profileKey(userId), profile),
  });
}
