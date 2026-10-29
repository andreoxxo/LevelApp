/** Primeros segmentos de ruta que se pueden abrir sin sesión. `/w/[slug]` es el enlace abierto (RF-41). */
const PUBLIC_SEGMENTS = new Set(['login', 'auth', 'w']);

export const isPublicRoute = (firstSegment: string | undefined) =>
  firstSegment !== undefined && PUBLIC_SEGMENTS.has(firstSegment);

/**
 * Destino tras iniciar sesión. Solo rutas internas: evita redirecciones abiertas
 * (`//otro-sitio.com`, `https://…`) y no vuelve a /login ni a /auth.
 */
export function safeNext(next: unknown): string {
  if (typeof next !== 'string' || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) {
    return '/';
  }
  if (next.startsWith('/login') || next.startsWith('/auth')) return '/';
  return next;
}
