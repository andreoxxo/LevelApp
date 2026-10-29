import { isPublicRoute, safeNext } from '../routes';

describe('isPublicRoute', () => {
  it('deja pasar login, callback y el enlace abierto del WOD', () => {
    expect(isPublicRoute('login')).toBe(true);
    expect(isPublicRoute('auth')).toBe(true);
    expect(isPublicRoute('w')).toBe(true);
  });

  it('protege el resto', () => {
    expect(isPublicRoute(undefined)).toBe(false);
    expect(isPublicRoute('perfil')).toBe(false);
    expect(isPublicRoute('historial')).toBe(false);
    expect(isPublicRoute('(coach)')).toBe(false);
  });
});

describe('safeNext', () => {
  it('acepta rutas internas', () => {
    expect(safeNext('/perfil')).toBe('/perfil');
    expect(safeNext('/w/abc123/run')).toBe('/w/abc123/run');
  });

  it('rechaza destinos externos o inválidos', () => {
    expect(safeNext('https://evil.com')).toBe('/');
    expect(safeNext('//evil.com')).toBe('/');
    expect(safeNext('/\\evil.com')).toBe('/');
    expect(safeNext(undefined)).toBe('/');
    expect(safeNext(['/perfil'])).toBe('/');
  });

  it('no vuelve a login ni al callback', () => {
    expect(safeNext('/login')).toBe('/');
    expect(safeNext('/auth/callback')).toBe('/');
  });
});
