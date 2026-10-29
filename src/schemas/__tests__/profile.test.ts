import { profileSchema, profileUpdateSchema } from '../profile';

describe('profileUpdateSchema', () => {
  it('acepta nombre, sexo y nivel válidos y recorta el nombre', () => {
    const parsed = profileUpdateSchema.parse({ display_name: '  Andrés  ', sex: 'm', default_level: 'fit' });
    expect(parsed).toEqual({ display_name: 'Andrés', sex: 'm', default_level: 'fit' });
  });

  it('rechaza nombre vacío', () => {
    expect(profileUpdateSchema.safeParse({ display_name: '   ', sex: 'f', default_level: 'fun' }).success).toBe(false);
  });

  it('rechaza niveles y sexos fuera del dominio', () => {
    expect(profileUpdateSchema.safeParse({ display_name: 'Jose', sex: 'x', default_level: 'fun' }).success).toBe(false);
    expect(profileUpdateSchema.safeParse({ display_name: 'Jose', sex: 'm', default_level: 'rx' }).success).toBe(false);
  });

  it('no permite editar is_coach', () => {
    const parsed = profileUpdateSchema.parse({ display_name: 'Jose', sex: 'm', default_level: 'eli', is_coach: true });
    expect(parsed).not.toHaveProperty('is_coach');
  });
});

describe('profileSchema', () => {
  it('acepta un perfil recién creado por el trigger (sexo sin definir)', () => {
    const row = {
      id: '6f1c2c1e-6d8b-4f3a-9d7e-2b1a0c9e8f7d',
      display_name: 'Jose',
      avatar_url: null,
      sex: null,
      default_level: 'fun',
      is_coach: false,
    };
    expect(profileSchema.parse(row)).toEqual(row);
  });
});
