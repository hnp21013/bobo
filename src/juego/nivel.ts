// Un nivel es un tablero inicial: qué objetos hay y dónde.

import { tipoDe, textoDe, esPalabra } from './palabras.ts';
import { Motor } from './motor.ts';

export interface Nivel {
  ancho: number;
  alto: number;
  tipo: number[];
  pos: number[];
  /** Nombre del decorado (colores del borde y del suelo). */
  tema: string;
  titulo: string;
  /** Pasos de la solución que conoce el ordenador, o 0 si no se sabe. */
  pasos: number;
  /** Pistas para pensar, de la idea más importante a la menos: no dicen qué hay que empujar. */
  consejos: string[];
}

export function estadoInicial(nivel: Nivel): Uint8Array {
  return Uint8Array.from([...nivel.tipo, ...nivel.pos]);
}

/** Un número que cambia si cambia el tablero. Dice si una partida a medias sigue siendo de este nivel. */
export const marcaDe = (nivel: Nivel): number => [...nivel.tipo, ...nivel.pos].reduce((h, v) => (Math.imul(h, 31) + v) | 0, nivel.ancho);

export function motorDe(nivel: Nivel): Motor {
  const m = new Motor(nivel.ancho, nivel.alto, nivel.tipo.length);
  m.carga(estadoInicial(nivel));
  return m;
}

/**
 * Lee un nivel dibujado con palabras separadas por espacios, una fila por línea.
 * En minúsculas las cosas (muro), en mayúsculas las fichas (MURO), y un punto para el suelo.
 */
export function nivelDeTexto(dibujo: string, tema = 'castillo', titulo = ''): Nivel {
  const filas = dibujo.trim().split('\n').map((f) => f.trim().split(/\s+/));
  const ancho = filas[0]!.length;
  const nivel: Nivel = {
    ancho, alto: filas.length, tipo: [], pos: [], tema, titulo, pasos: 0, consejos: [],
  };
  filas.forEach((fila, y) => {
    if (fila.length !== ancho) throw new Error(`La fila ${y + 1} tiene ${fila.length} casillas y no ${ancho}`);
    fila.forEach((ficha, x) => {
      if (ficha === '.') return;
      nivel.tipo.push(tipoDe(ficha));
      nivel.pos.push(y * ancho + x);
    });
  });
  return nivel;
}

/** El camino contrario: escribe un estado como texto (para pruebas y depuración). */
export function textoDeEstado(ancho: number, alto: number, estado: Uint8Array): string {
  const n = estado.length / 2;
  const celdas: string[] = new Array(ancho * alto).fill('.');
  for (let i = 0; i < n; i++) {
    const p = estado[n + i]!;
    if (p >= ancho * alto) continue;
    const t = estado[i]!;
    const s = esPalabra(t) ? textoDe(t) : textoDe(t).toLowerCase();
    celdas[p] = celdas[p] === '.' ? s : `${celdas[p]}+${s}`;
  }
  const largo = Math.max(...celdas.map((s) => s.length));
  const filas: string[] = [];
  for (let y = 0; y < alto; y++) {
    filas.push(celdas.slice(y * ancho, (y + 1) * ancho).map((s) => s.padEnd(largo)).join(' ').trimEnd());
  }
  return filas.join('\n');
}
