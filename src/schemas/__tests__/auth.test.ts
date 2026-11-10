import { authErrorMessage } from '@/features/auth/authErrors';

import { signInSchema, signUpSchema } from '../auth';

describe('signUpSchema', () => {
  it('normaliza correo y nombre', () => {
    expect(signUpSchema.parse({ display_name: ' Jose ', email: ' Jose@Mail.COM ', password: 'secreto1' })).toEqual({
      display_name: 'Jose',
      email: 'jose@mail.com',
      password: 'secreto1',
    });
  });

  it('exige nombre, correo válido y contraseña de 6+', () => {
    const r = signUpSchema.safeParse({ display_name: '', email: 'no-es-correo', password: '123' });
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.message)).toEqual([
      'Escribe tu nombre',
      'Escribe un correo válido',
      'La contraseña debe tener al menos 6 caracteres',
    ]);
  });
});

describe('signInSchema', () => {
  it('no aplica el mínimo de longitud al entrar (lo valida el servidor)', () => {
    expect(signInSchema.safeParse({ email: 'a@b.co', password: '1' }).success).toBe(true);
    expect(signInSchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false);
  });
});

describe('authErrorMessage', () => {
  it('traduce por código y por mensaje', () => {
    expect(authErrorMessage({ code: 'invalid_credentials', message: 'x' })).toBe('Correo o contraseña incorrectos');
    expect(authErrorMessage({ message: 'Invalid login credentials' })).toBe('Correo o contraseña incorrectos');
    expect(authErrorMessage({ message: 'User already registered' })).toMatch(/Ya existe una cuenta/);
    expect(authErrorMessage({ message: 'algo raro' })).toBe('No se pudo completar: algo raro');
  });
});
