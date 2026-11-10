/** Traduce los errores de Supabase Auth que puede ver el usuario. Usa `code` cuando existe. */
const BY_CODE: Record<string, string> = {
  invalid_credentials: 'Correo o contraseña incorrectos',
  user_already_exists: 'Ya existe una cuenta con ese correo. Entra con tu contraseña.',
  email_exists: 'Ya existe una cuenta con ese correo. Entra con tu contraseña.',
  email_not_confirmed: 'Confirma tu correo antes de entrar: revisa tu bandeja de entrada.',
  weak_password: 'La contraseña es muy débil. Usa una más larga o con más variedad.',
  over_email_send_rate_limit: 'Se enviaron demasiados correos. Espera unos minutos e inténtalo de nuevo.',
  over_request_rate_limit: 'Demasiados intentos. Espera un momento e inténtalo de nuevo.',
  signup_disabled: 'El registro de cuentas nuevas está desactivado.',
  email_address_invalid: 'Ese correo no es válido.',
  validation_failed: 'Revisa el correo y la contraseña.',
};

export function authErrorMessage(error: { code?: string; message: string }): string {
  if (error.code && BY_CODE[error.code]) return BY_CODE[error.code]!;
  const msg = error.message.toLowerCase();
  if (msg.includes('invalid login credentials')) return BY_CODE.invalid_credentials!;
  if (msg.includes('already registered')) return BY_CODE.user_already_exists!;
  if (msg.includes('email not confirmed')) return BY_CODE.email_not_confirmed!;
  if (msg.includes('rate limit')) return BY_CODE.over_request_rate_limit!;
  if (msg.includes('fetch')) return 'No hay conexión con el servidor. Revisa tu internet.';
  return `No se pudo completar: ${error.message}`;
}
