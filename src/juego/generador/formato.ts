// Cómo se guardan los niveles escogidos: una línea de texto cada uno, que se puede leer y corregir a mano.
//
//   B=1..../.M..mmm/...  34  M1 -G2 @
//
// Primero el tablero, fila a fila. En minúscula las cosas, en mayúscula las palabras que las nombran, un
// punto para el suelo, "=" para ES, "+" para Y, y las propiedades del 1 al 8. Después, los pasos de la
// solución. Y al final las ideas que hacen falta: "M1" es que el muro tiene que ser TÚ; "M>K", que tiene que
// convertirse en roca; con un guion delante, que hay que romper esa regla; y los sucesos, con un signo.
//
// Aquí todos los niveles usan las mismas cosas. El decorado se les pone al sacarlos.

import { COSA, NUM_TIPOS, TXT_ES, TXT_NOMBRE, TXT_PROP, TXT_Y, palabraDe, palabraProp } from '../palabras.ts';
import { NADA, bocetoVacio, type Boceto } from './boceto.ts';
import type { Idea } from './ideas.ts';

const LETRAS: readonly (readonly [cosa: number, letra: string])[] = [
  [COSA.BOBO, 'b'], [COSA.PATO, 'p'], [COSA.ROBOT, 'r'], [COSA.MURO, 'm'], [COSA.VALLA, 'v'], [COSA.ROCA, 'k'], [COSA.CAJA, 'c'],
  [COSA.AGUA, 'a'], [COSA.HOYO, 'h'], [COSA.FUEGO, 'f'], [COSA.PINCHO, 'x'], [COSA.BANDERA, 'g'], [COSA.COPA, 'o'],
  [COSA.LLAVE, 'l'], [COSA.PUERTA, 'd'], [COSA.FLOR, 'z'],
];

const signo: string[] = new Array(NUM_TIPOS).fill('?');
const tipo = new Map<string, number>();
const apunta = (t: number, s: string): void => { signo[t] = s; tipo.set(s, t); };
for (const [cosa, letra] of LETRAS) {
  apunta(cosa, letra);
  apunta(palabraDe(cosa), letra.toUpperCase());
}
for (let p = 0; p < 8; p++) apunta(palabraProp(p), String(p + 1));
apunta(TXT_ES, '=');
apunta(TXT_Y, '+');

export const escribeTablero = (b: Boceto): string => {
  let s = '';
  b.casilla.forEach((t, c) => { s += (c && c % b.ancho === 0 ? '/' : '') + (t === NADA ? '.' : signo[t]!); });
  return s;
};

export function leeTablero(s: string): Boceto {
  const filas = s.split('/');
  const b = bocetoVacio(filas[0]!.length, filas.length);
  [...filas.join('')].forEach((x, c) => {
    if (x === '.') return;
    const t = tipo.get(x);
    if (t === undefined) throw new Error(`No sé qué es "${x}" en ${s}`);
    b.casilla[c] = t;
  });
  return b;
}

/** Una idea, lista para explicarla: una regla que formar o romper, o algo que tiene que pasar. */
export type Clave =
  | { que: 'formar' | 'romper'; sujeto: number; objeto: number }
  | { que: 'palabra al agua' | 'ida y vuelta' | 'sacrificio' | 'varios' };

const SUCESOS = { '~': 'palabra al agua', '@': 'ida y vuelta', '!': 'sacrificio', '&': 'varios' } as const;
const SIGNO_SUCESO: Record<string, keyof typeof SUCESOS> = {
  'hundir palabra': '~', 'ida y vuelta': '@', sacrificarse: '!', 'ser varios': '&',
};

/** Las ideas que merece la pena recordar, de la más rara a la más normal. */
export const escribeIdeas = (ideas: readonly Idea[]): string => ideas.filter((i) => i.peso >= 2 || ideas.length < 3).map((i) => {
  if (i.regla < 0) return SIGNO_SUCESO[i.id] ?? '';
  const objeto = i.regla & 255;
  const regla = signo[palabraDe(i.regla >> 8)]! + (objeto >= TXT_PROP ? '' : '>') + signo[objeto]!;
  return i.id.includes('≠') || i.id.includes('≯') ? `-${regla}` : regla;
}).filter(Boolean).join(' ');

export const leeIdeas = (s: string): Clave[] => s.split(' ').filter(Boolean).map((x) => {
  if (x in SUCESOS) return { que: SUCESOS[x as keyof typeof SUCESOS] };
  const romper = x[0] === '-';
  const r = romper ? x.slice(1) : x;
  return { que: romper ? 'romper' : 'formar', sujeto: tipo.get(r[0]!)! - TXT_NOMBRE, objeto: tipo.get(r[r.length - 1]!)! };
});
