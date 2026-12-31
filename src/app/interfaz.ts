// Botones y rótulos. Cada pantalla se dibuja entera en cada fotograma y, al hacerlo, va diciendo
// qué botones hay y qué hace cada uno.

import {
  AMARILLO, BLANCO, BRILLO, CIAN, GOMA, GOMA_LUZ, GOMA_PULSADA, GOMA_SOMBRA, NEGRO, PLASTICO, PLASTICO_LUZ,
  PLASTICO_SOMBRA, ROJO, VERDE,
} from '../pantalla/colores.ts';
import { ICONOS } from '../pantalla/dibujos.ts';
import { anchoFina, leeDibujo, type Dibujo, type Lienzo } from '../pantalla/lienzo.ts';

export interface Boton {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  al: () => void;
  /** Actúa al pulsar y se repite mientras se mantenga el dedo. */
  repite?: boolean;
  /** Entre botones del mismo grupo se puede pasar sin levantar el dedo. */
  grupo?: string;
}

export type Icono = keyof typeof ICONOS;
const iconos = Object.fromEntries(Object.entries(ICONOS).map(([k, v]) => [k, leeDibujo(v)])) as Record<Icono, Dibujo>;
export const icono = (i: Icono): Dibujo => iconos[i];

export const ARCOIRIS = [ROJO + BRILLO, AMARILLO + BRILLO, VERDE + BRILLO, CIAN + BRILLO] as const;

export class Interfaz {
  l!: Lienzo;
  readonly pulsados = new Set<string>();
  private botones: Boton[] = [];

  empieza(l: Lienzo): void {
    this.l = l;
    this.botones = [];
  }

  /** Tapa los botones que hubiera debajo: se usa al abrir un cuadro encima de otra pantalla. */
  soloLoNuevo(): void {
    this.botones = [];
  }

  registra(b: Boton): boolean {
    this.botones.push(b);
    return this.pulsados.has(b.id);
  }

  boton(id: string): Boton | undefined {
    return this.botones.find((b) => b.id === id);
  }

  /** El botón que hay en ese punto; si se pisan dos, el último que se dibujó. */
  busca(x: number, y: number): Boton | undefined {
    let encontrado: Boton | undefined;
    for (const b of this.botones) if (x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h) encontrado = b;
    return encontrado;
  }

  /** Una tecla de goma, como las del Spectrum de 1982. */
  tecla(l: Lienzo, b: Boton & { icono?: Icono; giro?: number; letra?: string; rotulo?: string; aviso?: boolean }): void {
    const abajo = this.registra(b);
    const { x, y, w, h } = b;
    const dy = abajo ? 2 : 0;
    l.caja(x + 1, y + 3, w - 2, h - 2, PLASTICO_SOMBRA);
    if (!abajo) l.caja(x + 1, y + h - 3, w - 2, 3, GOMA_SOMBRA);
    const cara = abajo ? GOMA_PULSADA : b.aviso ? AMARILLO + BRILLO : GOMA;
    l.caja(x + 1, y + dy, w - 2, h - 3, cara);
    l.caja(x, y + dy + 1, w, h - 5, cara);
    if (!abajo) l.caja(x + 2, y, w - 4, 1, b.aviso ? BLANCO + BRILLO : GOMA_LUZ);
    const tinta = b.aviso ? NEGRO : BLANCO + BRILLO;
    const cx = x + w / 2;
    const cy = y + dy + (h - 3) / 2;
    if (b.icono && b.rotulo && h < 40 && w >= anchoFina(b.rotulo) + 23) {
      // Tecla baja: el rótulo va al lado del dibujo.
      const x0 = Math.round(cx - (16 + 3 + anchoFina(b.rotulo)) / 2);
      l.dibuja(iconos[b.icono], x0, Math.round(cy - 8), b.aviso ? { tinta } : {});
      l.fina(b.rotulo, x0 + 19, Math.round(cy - 3), tinta);
      return;
    }
    const conRotulo = b.rotulo ? 5 : 0;
    if (b.icono) {
      l.dibuja(iconos[b.icono], Math.round(cx - 8), Math.round(cy - 8 - conRotulo), { giro: b.giro ?? 0, ...(b.aviso ? { tinta } : {}) });
    } else if (b.letra) {
      l.centrado(b.letra, cx, Math.round(cy - 4 - conRotulo), tinta);
    }
    if (b.rotulo) l.fina(b.rotulo, Math.round(cx - anchoFina(b.rotulo) / 2), Math.round(cy + 5), tinta);
  }

  /** Un botón de menú: marco de color, y en INVERSE al pulsarlo. */
  cartel(l: Lienzo, b: Boton & { texto?: string; color: number; lleno?: boolean; zoom?: number }): boolean {
    const abajo = this.registra(b);
    const { x, y, w, h, color } = b;
    const lleno = abajo !== (b.lleno ?? false);
    l.caja(x, y, w, h, lleno ? color : NEGRO);
    l.marco(x, y, w, h, color, 2);
    for (const [i, j] of [[x, y], [x + w - 1, y], [x, y + h - 1], [x + w - 1, y + h - 1]] as const) l.punto(i, j, NEGRO);
    const zoom = b.zoom ?? 1;
    if (b.texto) l.centrado(b.texto, x + w / 2, Math.round(y + h / 2 - 4 * zoom + 0.5 * zoom), lleno ? NEGRO : color, zoom);
    return lleno;
  }

  /** El plástico negro de la carcasa. */
  carcasa(l: Lienzo, x: number, y: number, w: number, h: number): void {
    l.caja(x, y, w, h, PLASTICO);
    l.caja(x, y, w, 1, PLASTICO_LUZ);
  }

  /** La franja de colores en diagonal, con la base en (x, y) y esa altura. */
  arcoiris(l: Lienzo, x: number, y: number, alto: number, grueso = 6): void {
    ARCOIRIS.forEach((color, i) => {
      for (let j = 0; j < alto; j++) l.caja(x + i * grueso + Math.floor((alto - j) / 2), y + j, grueso, 1, color);
    });
  }
}
