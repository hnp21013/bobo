// Las tramas: con dos colores y paciencia se consigue todo lo demás. Aquí está la matriz de Bayer, que
// reparte los píxeles de un fundido de manera que siempre parezca puesto a mano.

const BAYER = [0, 1, 2, 3].reduce<number[][]>((m, _, vuelta) => {
  if (vuelta === 3) return m;
  const n = m.length;
  return Array.from({ length: n * 2 }, (_f, y) => Array.from({ length: n * 2 }, (_c, x) =>
    4 * m[y % n]![x % n]! + [[0, 2], [3, 1]][Math.floor(y / n)]![Math.floor(x / n)]!));
}, [[0]]).flat();

/** El turno de ese píxel, entre 0 y 1. Con `trama(x, y) < f` se pinta una parte `f` de los píxeles. */
export const trama = (x: number, y: number): number => (BAYER[(y & 7) * 8 + (x & 7)]! + 0.5) / 64;

/** Un número entre 0 y 1 que siempre es el mismo para lo mismo: para que lo casual no baile entre fotogramas. */
export function suerte(a: number, b = 0): number {
  let h = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 7, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
}

/** Sale deprisa y llega despacio. */
export const frena = (f: number): number => 1 - (1 - f) ** 3;
/** Se pasa un poco y vuelve: para lo que aparece de golpe. */
export const rebota = (f: number): number => 1 + 2.7 * (f - 1) ** 3 + 1.7 * (f - 1) ** 2;
export const entre = (v: number, min = 0, max = 1): number => Math.min(max, Math.max(min, v));
