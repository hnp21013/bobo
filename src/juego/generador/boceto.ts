// El tablero en borrador con el que trabaja el generador: como mucho, una cosa por casilla.

import { esPalabra, tipoDe } from '../palabras.ts';

export interface Boceto {
  ancho: number;
  alto: number;
  /** Tipo de lo que hay en cada casilla, o NADA. */
  casilla: Int16Array;
}

export const NADA = -1;

export const bocetoVacio = (ancho: number, alto: number): Boceto => ({ ancho, alto, casilla: new Int16Array(ancho * alto).fill(NADA) });

/** Lee un tablero escrito con palabras, como los de la escuela. */
export function bocetoDeTexto(dibujo: string): Boceto {
  const filas = dibujo.trim().split('\n').map((f) => f.trim().split(/\s+/));
  const b = bocetoVacio(filas[0]!.length, filas.length);
  filas.flat().forEach((ficha, c) => { if (ficha !== '.') b.casilla[c] = tipoDe(ficha); });
  return b;
}

export const copia = (b: Boceto): Boceto => ({ ...b, casilla: b.casilla.slice() });

export function estadoDe(b: Boceto): Uint8Array {
  const tipo: number[] = [];
  const pos: number[] = [];
  b.casilla.forEach((t, c) => {
    if (t === NADA) return;
    tipo.push(t);
    pos.push(c);
  });
  return Uint8Array.from([...tipo, ...pos]);
}

export function casillasCon(b: Boceto, vale: (tipo: number) => boolean): number[] {
  const lista: number[] = [];
  b.casilla.forEach((t, c) => { if (vale(t)) lista.push(c); });
  return lista;
}

export const vacias = (b: Boceto): number[] => casillasCon(b, (t) => t === NADA);

/**
 * Cambia filas por columnas. Como las frases se leen hacia la derecha y hacia abajo, siguen diciendo
 * lo mismo y el nivel se resuelve igual, pero parece otro.
 */
export function gira(b: Boceto): Boceto {
  const g = bocetoVacio(b.alto, b.ancho);
  b.casilla.forEach((t, c) => { g.casilla[(c % b.ancho) * b.alto + Math.floor(c / b.ancho)] = t; });
  return g;
}

/** Quita una fila entera. */
export function sinFila(b: Boceto, y: number): Boceto {
  const s = bocetoVacio(b.ancho, b.alto - 1);
  b.casilla.forEach((t, c) => {
    const f = Math.floor(c / b.ancho);
    if (f !== y) s.casilla[(f > y ? f - 1 : f) * b.ancho + (c % b.ancho)] = t;
  });
  return s;
}

/** Mete una fila vacía delante de la fila `y`. */
export function conFila(b: Boceto, y: number): Boceto {
  const s = bocetoVacio(b.ancho, b.alto + 1);
  b.casilla.forEach((t, c) => {
    const f = Math.floor(c / b.ancho);
    s.casilla[(f >= y ? f + 1 : f) * b.ancho + (c % b.ancho)] = t;
  });
  return s;
}

/**
 * Sitios para una frase donde nadie la podrá mover: a lo largo de un borde (o de otra frase que ya
 * esté fija) y con una punta apoyada.
 */
export function sitiosFijos(b: Boceto, largo: number): number[][] {
  const { ancho: w, alto: h, casilla } = b;
  const firme = (x: number, y: number): boolean => x < 0 || y < 0 || x >= w || y >= h || esPalabra(casilla[y * w + x]!);
  const sitios: number[][] = [];
  for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
    for (let y = 0; y + dy * (largo - 1) < h; y++) {
      for (let x = 0; x + dx * (largo - 1) < w; x++) {
        const celdas = Array.from({ length: largo }, (_, i) => (y + dy * i) * w + x + dx * i);
        if (celdas.some((c) => casilla[c] !== NADA)) continue;
        const lado = (s: number) => celdas.every((_, i) => firme(x + dx * i + dy * s, y + dy * i + dx * s));
        if (!lado(1) && !lado(-1)) continue;
        if (firme(x - dx, y - dy) || firme(x + dx * largo, y + dy * largo)) sitios.push(celdas);
      }
    }
  }
  return sitios;
}
