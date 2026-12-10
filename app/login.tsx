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
import { colors } from '@/theme/tokens';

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
    <View className="flex-1 items-center justify-center bg-primate-bg px-5">
      <View className="w-full max-w-sm gap-6">
        <View className="gap-2">
          <Text className="font-display text-4xl font-extrabold tracking-widest text-primate-yellow">PRIMATE</Text>
          <Text className="font-sans text-base text-primate-secondary">Arma tu WOD y ejecútalo guiado por el temporizador.</Text>
        </View>

        {missingEnv.length > 0 && (
          <View className="rounded-card border border-primate-warning/40 bg-primate-warning/10 p-3">
            <Text className="font-sans text-sm text-primate-warning">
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

        {error && <Text className="font-sans text-sm text-primate-error">{error}</Text>}
        {notice && <Text className="font-sans text-sm text-primate-success">{notice}</Text>}

        <Pressable
          accessibilityRole="button"
          onPress={submit}
          disabled={busy}
          className="min-h-12 flex-row items-center justify-center gap-3 rounded-control bg-primate-yellow px-5 py-4 active:bg-primate-yellow-hover disabled:opacity-40"
        >
          {busy ? <ActivityIndicator color={colors["on-yellow"]} /> : null}
          <Text className="font-sans text-sm font-bold uppercase tracking-wider text-primate-on-yellow">{mode === 'signin' ? 'Entrar' : 'Crear cuenta'}</Text>
        </Pressable>

        {settings.data?.external.google && (
          <Pressable
            accessibilityRole="button"
            onPress={signInWithGoogle}
            disabled={busy}
            className="min-h-12 items-center rounded-control bg-primate-white px-5 py-4 active:opacity-80 disabled:opacity-40"
          >
            <Text className="font-sans text-sm font-bold text-primate-bg">Continuar con Google</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

function Field({ label, hint, ...props }: TextInputProps & { label: string; hint?: string }) {
  return (
    <View className="gap-1">
      <Text className="font-sans text-sm font-medium text-primate-secondary">{label}</Text>
      <TextInput
        {...props}
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        className="rounded-control border border-primate-border-input bg-primate-surface px-4 py-3 font-sans text-base text-primate-text focus:border-primate-yellow"
      />
      {hint && <Text className="font-sans text-xs text-primate-secondary">{hint}</Text>}
    </View>
  );
}
