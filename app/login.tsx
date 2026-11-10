import * as Linking from 'expo-linking';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';

import { Segmented } from '@/components/Segmented';
import { authErrorMessage } from '@/features/auth/authErrors';
import { safeNext } from '@/features/auth/routes';
import { useAuthSettings } from '@/lib/authSettings';
import { missingEnv } from '@/lib/env';
import { supabase } from '@/lib/supabase';
import { PASSWORD_MIN, signInSchema, signUpSchema } from '@/schemas/auth';

type Mode = 'signin' | 'signup';

const modeOptions: { value: Mode; label: string }[] = [
  { value: 'signin', label: 'Entrar' },
  { value: 'signup', label: 'Crear cuenta' },
];

export default function Login() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const settings = useAuthSettings();
  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // En web, createURL devuelve <origin>/auth/callback (docs/02 §5). La query se arma a mano
  // porque `queryParams` de expo-linking codifica dos veces en web.
  const callbackUrl = () => `${Linking.createURL('/auth/callback')}?next=${encodeURIComponent(safeNext(next))}`;

  const changeMode = (value: Mode) => {
    setMode(value);
    setError(null);
    setNotice(null);
  };

  // Con sesión, el layout redirige solo a `next`; aquí solo se manejan errores y avisos.
  const signIn = async () => {
    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Revisa los datos');
    setBusy(true);
    const { error: authError } = await supabase.auth.signInWithPassword(parsed.data);
    if (authError) setError(authErrorMessage(authError));
    setBusy(false);
  };

  const signUp = async () => {
    const parsed = signUpSchema.safeParse({ display_name: name, email, password });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Revisa los datos');
    setBusy(true);
    const { data, error: authError } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: { data: { full_name: parsed.data.display_name }, emailRedirectTo: callbackUrl() },
    });
    if (authError) setError(authErrorMessage(authError));
    else if (!data.session) {
      // «Confirm email» activo en el proyecto: la cuenta existe pero falta confirmar.
      setNotice(`Te enviamos un correo a ${parsed.data.email}. Abre el enlace para confirmar tu cuenta y luego entra aquí.`);
      setMode('signin');
      setPassword('');
    }
    setBusy(false);
  };

  const submit = () => {
    setError(null);
    setNotice(null);
    return mode === 'signin' ? signIn() : signUp();
  };

  const signInWithGoogle = async () => {
    setBusy(true);
    setError(null);
    const { error: oauthError } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: callbackUrl() } });
    // Si no hay error, el navegador ya va camino a Google.
    if (oauthError) {
      setError(authErrorMessage(oauthError));
      setBusy(false);
    }
  };

  return (
    <View className="flex-1 items-center justify-center bg-zinc-950 px-6">
      <View className="w-full max-w-sm gap-6">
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

        <Segmented options={modeOptions} value={mode} onChange={changeMode} />

        <View className="gap-3">
          {mode === 'signup' && (
            <Field label="Nombre" value={name} onChangeText={setName} autoComplete="name" textContentType="name" />
          )}
          <Field
            label="Correo"
            value={email}
            onChangeText={setEmail}
            autoComplete="email"
            textContentType="emailAddress"
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <Field
            label="Contraseña"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            textContentType={mode === 'signin' ? 'password' : 'newPassword'}
            autoCapitalize="none"
            onSubmitEditing={submit}
            hint={mode === 'signup' ? `Mínimo ${PASSWORD_MIN} caracteres` : undefined}
          />
        </View>

        {error && <Text className="text-sm text-red-400">{error}</Text>}
        {notice && <Text className="text-sm text-lime-300">{notice}</Text>}

        <Pressable
          accessibilityRole="button"
          onPress={submit}
          disabled={busy}
          className="flex-row items-center justify-center gap-3 rounded-xl bg-lime-400 py-4 active:opacity-80 disabled:opacity-60"
        >
          {busy ? <ActivityIndicator color="#09090b" /> : null}
          <Text className="text-base font-bold text-zinc-950">{mode === 'signin' ? 'Entrar' : 'Crear cuenta'}</Text>
        </Pressable>

        {settings.data?.external.google && (
          <Pressable
            accessibilityRole="button"
            onPress={signInWithGoogle}
            disabled={busy}
            className="items-center rounded-xl bg-white py-4 active:opacity-80 disabled:opacity-60"
          >
            <Text className="text-base font-semibold text-zinc-900">Continuar con Google</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

function Field({ label, hint, ...props }: TextInputProps & { label: string; hint?: string }) {
  return (
    <View className="gap-1">
      <Text className="text-sm font-medium text-zinc-300">{label}</Text>
      <TextInput
        {...props}
        accessibilityLabel={label}
        placeholderTextColor="#71717a"
        className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3 text-base text-zinc-100"
      />
      {hint && <Text className="text-xs text-zinc-500">{hint}</Text>}
    </View>
  );
}
