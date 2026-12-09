/** Partículas que se mantienen en minúscula dentro de un nombre (excepto al inicio). */
const PARTICLES = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e', 'da', 'das', 'do', 'dos', 'van', 'von']);

const capitalize = (w: string) => (w ? w.charAt(0).toLocaleUpperCase('es-CO') + w.slice(1) : w);

/**
 * Nombre en formato Título a partir del documento ("BRYAN DAVID" → "Bryan David",
 * "ORTIZ DE LA HOZ" → "Ortiz de la Hoz", "MARÍA-JOSÉ O'NEIL" → "María-José O'Neil").
 */
export function toTitleCaseName(raw: string | null | undefined): string {
  const clean = String(raw ?? '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleLowerCase('es-CO');
  if (!clean) return '';
  return clean
    .split(' ')
    .map((word, i) => {
      if (i > 0 && PARTICLES.has(word)) return word;
      return word
        .split('-')
        .map((part) => part.split("'").map(capitalize).join("'"))
        .join('-');
    })
    .join(' ');
}

/** Comparación de nombres sin distinguir mayúsculas, tildes ni espacios repetidos. */
export function sameName(a: string | null | undefined, b: string | null | undefined): boolean {
  const norm = (s: string | null | undefined) =>
    String(s ?? '')
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  return norm(a) === norm(b);
}
