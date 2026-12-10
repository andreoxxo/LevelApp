import { Platform } from 'react-native';

/**
 * Carga Exo 2 (display, cronómetro) e Inter (UI) desde Google Fonts en web.
 * Un `@import` en global.css no llega al navegador (Metro lo descarta), por eso se inyecta el <link>.
 * Al llegar a app nativa habrá que cargarlas con expo-font.
 */
export const BRAND_FONTS_URL =
  'https://fonts.googleapis.com/css2?family=Exo+2:wght@600;700;800&family=Inter:wght@400;500;600;700&display=swap';

export function loadBrandFonts(doc: Document | undefined = Platform.OS === 'web' && typeof document !== 'undefined' ? document : undefined) {
  if (!doc || doc.querySelector(`link[href="${BRAND_FONTS_URL}"]`)) return;
  for (const origin of ['https://fonts.googleapis.com', 'https://fonts.gstatic.com']) {
    const preconnect = doc.createElement('link');
    preconnect.rel = 'preconnect';
    preconnect.href = origin;
    if (origin.includes('gstatic')) preconnect.crossOrigin = 'anonymous';
    doc.head.appendChild(preconnect);
  }
  const link = doc.createElement('link');
  link.rel = 'stylesheet';
  link.href = BRAND_FONTS_URL;
  doc.head.appendChild(link);
}
