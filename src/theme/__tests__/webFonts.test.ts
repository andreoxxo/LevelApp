import { BRAND_FONTS_URL, loadBrandFonts } from '../webFonts';

type FakeLink = { rel: string; href: string; crossOrigin?: string };

function fakeDocument() {
  const head: FakeLink[] = [];
  const doc = {
    head: { appendChild: (el: FakeLink) => head.push(el) },
    createElement: () => ({ rel: '', href: '' }),
    querySelector: (selector: string) => head.find((el) => selector === `link[href="${el.href}"]`) ?? null,
  };
  return { doc: doc as unknown as Document, head };
}

describe('loadBrandFonts', () => {
  it('agrega la hoja de Google Fonts con Exo 2 e Inter', () => {
    const { doc, head } = fakeDocument();
    loadBrandFonts(doc);
    const sheet = head.find((el) => el.rel === 'stylesheet');
    expect(sheet?.href).toBe(BRAND_FONTS_URL);
    expect(BRAND_FONTS_URL).toContain('Exo+2');
    expect(BRAND_FONTS_URL).toContain('Inter');
  });

  it('no duplica el <link> si se llama dos veces', () => {
    const { doc, head } = fakeDocument();
    loadBrandFonts(doc);
    loadBrandFonts(doc);
    expect(head.filter((el) => el.rel === 'stylesheet')).toHaveLength(1);
  });

  it('no hace nada sin document (nativo)', () => {
    expect(() => loadBrandFonts(undefined)).not.toThrow();
  });
});
