// Lo que salta, chisporrotea y se hunde en el tablero. Cada efecto sabe dibujarse en cualquier momento de
// su vida sin recordar nada: así da igual que el móvil vaya a 60 fotogramas por segundo o a 20.

import type { Dir } from '../juego/motor.ts';
import { AZUL, BLANCO, BRILLO, CIAN, COLOR_BOBO, NADA } from './colores.ts';
import { LADO } from './fichas.ts';
import type { Dibujo, Lienzo } from './lienzo.ts';
import { entre, frena, suerte, trama } from './trama.ts';

export interface Efecto {
  empieza: number;
  dura: number;
  /** `f` va de 0 a 1. */
  pinta(l: Lienzo, f: number): void;
}

const AVANCE = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;

/** Una crucecita: del punto a la cruz grande y vuelta al punto. Tamaño de 0 a 3. */
export function cruz(l: Lienzo, x: number, y: number, tam: number, color: number): void {
  if (tam < 0) return;
  l.punto(x, y, color);
  for (let k = 1; k <= tam; k++) {
    // La grande tiene los brazos sueltos, que brilla más.
    if (tam === 3 && k === 1) continue;
    l.punto(x + k, y, color); l.punto(x - k, y, color);
    l.punto(x, y + k, color); l.punto(x, y - k, color);
  }
}

const TAMANOS = [0, 1, 2, 3, 2, 1, 0];
/** El tamaño de una cruz que nace, crece y se apaga. */
export const destello = (f: number): number => (f < 0 || f >= 1 ? -1 : TAMANOS[Math.floor(f * TAMANOS.length)]!);

/** Una circunferencia de píxeles sueltos, cada vez más rala. */
export function aro(l: Lienzo, cx: number, cy: number, radio: number, color: number, lleno = 1, achatado = 1): void {
  const pasos = Math.max(8, Math.ceil(radio * 7));
  let ultimo = -1;
  for (let k = 0; k < pasos; k++) {
    const a = (k / pasos) * 2 * Math.PI;
    const x = Math.round(cx + Math.cos(a) * radio);
    const y = Math.round(cy + Math.sin(a) * radio * achatado);
    const aqui = y * l.ancho + x;
    if (aqui !== ultimo && trama(x, y) < lleno) l.punto(x, y, color);
    ultimo = aqui;
  }
}

/** Cruces que salen despedidas de una casilla: aquí acaba de pasar algo bueno. */
export const chispas = (x: number, y: number, color: number, empieza: number, cuantas = 6): Efecto => ({
  empieza, dura: 420,
  pinta(l, f) {
    const lejos = frena(f);
    for (let k = 0; k < cuantas; k++) {
      const a = (k / cuantas) * 2 * Math.PI + suerte(x, y);
      const r = 4 + lejos * (7 + 5 * suerte(k, x + y));
      const tam = destello(entre(f * 1.15 - 0.15 * suerte(k, 3), 0, 0.999));
      cruz(l, Math.round(x + 8 + Math.cos(a) * r), Math.round(y + 8 + Math.sin(a) * r), Math.min(2, tam), k % 3 ? color : BLANCO + BRILLO);
    }
  },
});

/** Un aro que se abre y se deshace. */
export const onda = (x: number, y: number, color: number, empieza: number, hasta = 22, dura = 380): Efecto => ({
  empieza, dura,
  pinta(l, f) { aro(l, x + 8, y + 8, 3 + frena(f) * hasta, color, 1.1 - f); },
});

/** Algo cae dentro de otra cosa y se lo traga: baja, se cierra por encima y quedan ondas y burbujas. */
export const hundimiento = (x: number, y: number, cae: readonly Dibujo[], fondo: Dibujo | null, tinta: number, bobo: number, empieza: number): Efecto => ({
  empieza, dura: 620,
  pinta(l, f) {
    const baja = entre(f / 0.45);
    // El charco se seca poco a poco, con la trama.
    if (fondo) {
      const queda = 1 - entre((f - 0.35) / 0.5);
      for (let j = 0; j < LADO; j++) for (let i = 0; i < LADO; i++) {
        const c = fondo.px[j * LADO + i]!;
        if (c !== NADA && trama(x + i, y + j) < queda) l.punto(x + i, y + j, c);
      }
    }
    const hondo = Math.round(baja * baja * LADO);
    if (baja < 1) for (const d of cae) l.dibuja(d, x, y + hondo, { bobo, filas: LADO - hondo });
    for (const retraso of [0.2, 0.38]) {
      const g = (f - retraso) / 0.5;
      if (g > 0 && g < 1) aro(l, x + 8, y + 10, 2 + g * 11, tinta, 1.2 - g, 0.5);
    }
    for (let k = 0; k < 4; k++) {
      const g = (f - 0.3 - k * 0.1) / 0.35;
      if (g <= 0 || g >= 1) continue;
      const bx = x + 3 + Math.round(suerte(k, x) * 9 + Math.sin(g * 9 + k));
      l.marco(bx, Math.round(y + 11 - g * 13), k % 2 ? 2 : 3, k % 2 ? 2 : 3, tinta);
    }
  },
});

/** La puerta se abre hacia un lado, girando sobre las bisagras. */
export const apertura = (x: number, y: number, puerta: Dibujo, llave: Dibujo | null, bobo: number, empieza: number): Efecto => ({
  empieza, dura: 420,
  pinta(l, f) {
    const g = entre(f / 0.6);
    const w = Math.round(LADO * Math.cos(g * Math.PI / 2));
    if (w > 0) l.dibujaEstirado(puerta, x, y, w, LADO, { bobo });
    if (llave && f < 0.35) l.dibujaEstirado(llave, x + 2, y + 2, LADO - 4, Math.max(1, Math.round((LADO - 4) * Math.abs(Math.cos(f * 9)))), { bobo });
    for (let k = 0; k < 5; k++) {
      const s = f * 1.3 - k * 0.12;
      cruz(l, x + 2 + Math.round(suerte(k, y) * 12), Math.round(y + 2 + suerte(k, x) * 12 - f * 4), Math.min(2, destello(s)), k % 2 ? BLANCO + BRILLO : CIAN + BRILLO);
    }
  },
});

/** Se hace añicos: los mismos píxeles del dibujo, a pedazos y cada uno por su lado. */
export const anicos = (x: number, y: number, d: Dibujo, bobo: number, empieza: number): Efecto => ({
  empieza, dura: 560,
  pinta(l, f) {
    const tam = 4;
    for (let b = 0; b < LADO / tam; b++) for (let a = 0; a < LADO / tam; a++) {
      const k = b * 4 + a;
      const vx = (a - 1.5) * 9 + (suerte(k, x) - 0.5) * 16;
      const vy = (b - 1.5) * 7 - 14 - suerte(k, y) * 12;
      const dx = Math.round(x + a * tam + vx * f);
      const dy = Math.round(y + b * tam + vy * f + 46 * f * f);
      for (let j = 0; j < tam; j++) for (let i = 0; i < tam; i++) {
        const c = d.px[(b * tam + j) * LADO + a * tam + i]!;
        if (c !== NADA && trama(i * 2 + a, j * 2 + b) > f * 1.37 - 0.35) l.punto(dx + i, dy + j, c === COLOR_BOBO ? bobo : c);
      }
    }
  },
});

/** El polvillo que levantan los pies. */
export const polvo = (x: number, y: number, dir: Dir, empieza: number): Efecto => ({
  empieza, dura: 240,
  pinta(l, f) {
    const [dx, dy] = AVANCE[dir];
    for (let k = 0; k < 3; k++) {
      if (f > 0.65 + 0.15 * k) continue;
      const s = suerte(k, x + y * 3);
      const px = x + 8 - dx * (4 + f * 5) + (dx ? 0 : (k - 1) * 4) + (s - 0.5) * 3;
      const py = y + 14 - (dy ? dy * 4 : 0) - f * (2 + 3 * s) - (dx ? k * 1.5 : 0);
      const tam = f < 0.35 ? 2 : 1;
      l.caja(Math.round(px), Math.round(py), tam, tam, BLANCO);
    }
  },
});

/** El golpe contra algo que no se mueve. */
export const choque = (x: number, y: number, dir: Dir, empieza: number): Efecto => ({
  empieza, dura: 170,
  pinta(l, f) {
    const [dx, dy] = AVANCE[dir];
    const cx = x + 8 + dx * 9;
    const cy = y + 8 + dy * 9;
    const r = 2 + Math.round(f * 4);
    for (const lado of [-1, 0, 1]) {
      if (f > 0.7 && lado === 0) continue;
      l.punto(Math.round(cx - dx * (lado ? r * 0.6 : r) + (dx ? 0 : lado * r)), Math.round(cy - dy * (lado ? r * 0.6 : r) + (dy ? 0 : lado * r)), BLANCO + BRILLO);
    }
  },
});

/** Una frase se rompe: las rayas que la encendían se caen a trocitos. */
export const rotura = (x: number, y: number, empieza: number): Efecto => ({
  empieza, dura: 420,
  pinta(l, f) {
    for (let k = 0; k < 8; k++) {
      const abajo = k >= 4;
      const s = suerte(k, x + y);
      if (f > 0.55 + 0.45 * s) continue;
      const px = x + 1 + (k % 4) * 4 + (s - 0.5) * 10 * f;
      const py = y + (abajo ? 15 : 0) - 9 * f * (abajo ? 0.3 : 1) * s + 26 * f * f;
      l.caja(Math.round(px), Math.round(py), f < 0.4 ? 3 : 2, 1, k % 3 ? BLANCO + BRILLO : AZUL + BRILLO);
    }
  },
});

/** Zetas que suben: quien juega se lo está pensando mucho. */
export function zetas(l: Lienzo, x: number, y: number, t: number): void {
  for (let k = 0; k < 2; k++) {
    const f = ((t / 2400 + k / 2) % 1);
    const tam = f < 0.45 ? 3 : 4;
    const px = Math.round(x + 12 + f * 5 + Math.sin(f * 8) * 1.5);
    const py = Math.round(y + 2 - f * 11);
    if (f > 0.9) continue;
    l.caja(px, py, tam, 1, BLANCO + BRILLO);
    l.caja(px, py + tam, tam, 1, BLANCO + BRILLO);
    for (let i = 1; i < tam; i++) l.punto(px + tam - 1 - i, py + i, BLANCO + BRILLO);
  }
}

/** Le quita el brillo a una parte `f` de lo que haya dibujado: se va la luz. */
export function apaga(l: Lienzo, f: number): void {
  if (f <= 0) return;
  for (let y = 0, k = 0; y < l.alto; y++) for (let x = 0; x < l.ancho; x++, k++) {
    const c = l.px[k]!;
    if (c > BRILLO && c < 16 && trama(x, y) < f) l.px[k] = c - BRILLO;
  }
}
