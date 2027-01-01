// Botones y rótulos. Cada pantalla se dibuja entera en cada fotograma y, al hacerlo, va diciendo
// qué botones hay y qué hace cada uno.

import {
  AMARILLO, BLANCO, BRILLO, CIAN, GOMA, GOMA_LUZ, GOMA_PULSADA, GOMA_SOMBRA, NEGRO, PLASTICO, PLASTICO_LUZ,
  PLASTICO_SOMBRA, ROJO, VERDE,
} from '../pantalla/colores.ts';
import { ICONOS } from '../pantalla/dibujos.ts';
import { anchoFina, leeDibujo, type Dibujo, type Lienzo } from '../pantalla/lienzo.ts';
import { entre, trama } from '../pantalla/trama.ts';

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
  /** Cuánto está hundido cada botón, de 0 a 1. Solo los que no están en reposo. */
  private readonly hundidos = new Map<string, { cuanto: number; t: number }>();
  private t = 0;
  private sordaHasta = 0;

  empieza(l: Lienzo, t: number): void {
    this.l = l;
    this.t = t;
    this.botones = [];
    // Los que ya no se dibujan no tienen que volver de ningún sitio.
    for (const [id, h] of this.hundidos) if (t - h.t > 300) this.hundidos.delete(id);
  }

  /** ¿Hay algún botón a medio hundir? */
  get viva(): boolean {
    return this.hundidos.size > 0 || this.pulsados.size > 0;
  }

  ensordece(hasta: number): void {
    this.sordaHasta = hasta;
    this.hundidos.clear();
  }

  get sorda(): boolean {
    return performance.now() < this.sordaHasta;
  }

  /** Se hunde deprisa y vuelve algo más despacio, como la goma. */
  private hundido(id: string): number {
    const abajo = this.pulsados.has(id);
    const h = this.hundidos.get(id) ?? { cuanto: 0, t: this.t };
    const dt = Math.min(60, this.t - h.t);
    h.cuanto = entre(h.cuanto + (abajo ? Math.max(dt, 16) / 55 : -dt / 130));
    h.t = this.t;
    if (!abajo && h.cuanto === 0) this.hundidos.delete(id);
    else this.hundidos.set(id, h);
    return h.cuanto;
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
    if (this.sorda) return undefined;
    let encontrado: Boton | undefined;
    for (const b of this.botones) if (x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h) encontrado = b;
    return encontrado;
  }

  /** Una tecla de goma, como las del Spectrum de 1982. */
  tecla(l: Lienzo, b: Boton & { icono?: Icono; giro?: number; letra?: string; rotulo?: string; aviso?: boolean }): void {
    this.registra(b);
    const { x, y, w, h } = b;
    const hondo = this.hundido(b.id);
    const abajo = hondo > 0.5;
    const dy = Math.round(3 * hondo);
    // La base oscura, y la sombra que deja la tecla mientras está levantada.
    l.caja(x + 1, y + 3, w - 2, h - 2, PLASTICO_SOMBRA);
    if (dy < 3) l.caja(x + 1, y + h - 3, w - 2, 3 - dy, GOMA_SOMBRA);
    const cara = abajo ? GOMA_PULSADA : b.aviso ? AMARILLO + BRILLO : GOMA;
    const alta = h - 3;
    l.caja(x + 1, y + dy, w - 2, alta, cara);
    l.caja(x, y + dy + 1, w, alta - 2, cara);
    if (!abajo) {
      // La luz viene de arriba a la izquierda.
      const luz = b.aviso ? BLANCO + BRILLO : GOMA_LUZ;
      l.caja(x + 2, y + dy, w - 4, 1, luz);
      l.caja(x, y + dy + 2, 1, Math.round(alta * 0.55), luz);
      l.punto(x + 1, y + dy + 1, luz);
      if (!b.aviso) l.caja(x + w - 1, y + dy + 3, 1, alta - 5, GOMA_PULSADA);
    }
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
  cartel(l: Lienzo, b: Boton & { texto?: string; color: number; lleno?: boolean; zoom?: number; brilla?: boolean }): boolean {
    this.registra(b);
    const { x, y, w, h, color } = b;
    const hondo = this.hundido(b.id);
    // Se llena (o se vacía) con la trama, no de golpe.
    const tinta = b.lleno ? 1 - hondo : hondo;
    const lleno = tinta > 0.5;
    l.caja(x, y, w, h, tinta >= 1 ? color : NEGRO);
    if (tinta > 0 && tinta < 1) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (trama(i, j) < tinta) l.punto(x + i, y + j, color);
    }
    l.marco(x, y, w, h, color, 2);
    if (b.brilla && lleno) this.reflejo(l, b);
    for (const [i, j] of [[x, y], [x + w - 1, y], [x, y + h - 1], [x + w - 1, y + h - 1]] as const) l.punto(i, j, NEGRO);
    const zoom = b.zoom ?? 1;
    if (b.texto) l.centrado(b.texto, x + w / 2, Math.round(y + h / 2 - 4 * zoom + 0.5 * zoom), lleno ? NEGRO : color, zoom);
    return lleno;
  }

  /** Cada pocos segundos, un reflejo cruza el botón a saltos de atributo: es el que hay que pulsar. */
  private reflejo(l: Lienzo, { x, y, w, h }: Boton): void {
    const paso = Math.floor((this.t % 2600) / 38);
    for (let j = 0; j < h; j += 4) for (let i = 0; i < w; i += 8) {
      const k = (i >> 3) + Math.floor((h - j) / 8);
      if (k === paso || k === paso - 1) l.caja(x + i, y + j, Math.min(8, w - i), Math.min(4, h - j), BLANCO + BRILLO);
    }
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
