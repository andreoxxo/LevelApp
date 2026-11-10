import { z } from 'zod';

/** Mínimo de Supabase Auth por defecto (Authentication → Policies → Password). */
export const PASSWORD_MIN = 6;

const email = z.string().trim().toLowerCase().email('Escribe un correo válido');
const password = z.string().min(PASSWORD_MIN, `La contraseña debe tener al menos ${PASSWORD_MIN} caracteres`);

export const signInSchema = z.object({ email, password: z.string().min(1, 'Escribe tu contraseña') });
export type SignIn = z.infer<typeof signInSchema>;

/** El nombre va a `raw_user_meta_data.full_name`, que el trigger copia al perfil (RF-02). */
export const signUpSchema = z.object({
  display_name: z.string().trim().min(1, 'Escribe tu nombre'),
  email,
  password,
});
export type SignUp = z.infer<typeof signUpSchema>;
