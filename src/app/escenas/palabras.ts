// El diccionario: qué hace cada palabra, con una demostración que se juega sola.

import { PROP, PROPIEDADES, TXT_Y, palabraProp } from '../../juego/palabras.ts';
import { AMARILLO, BLANCO, BRILLO, CIAN, NEGRO, VERDE } from '../../pantalla/colores.ts';
import { colorDe, ficha } from '../../pantalla/fichas.ts';
import { renglones, type Lienzo } from '../../pantalla/lienzo.ts';
import { PROFESOR } from '../../pantalla/retratos.ts';
import { jugador } from '../guardado.ts';
import { icono } from '../interfaz.ts';
import type { App, Escena } from './base.ts';
import { Demo } from './demo.ts';

interface Pagina {
  titulo: string;
  texto: string;
  /** Propiedad que se explica, si es una. */
  prop?: number | undefined;
  demo: number | string;
}

const PAGINA_Y: Pagina = { titulo: 'Y', texto: 'SIRVE PARA DECIR DOS COSAS A LA VEZ: EL PATO Y LA ROCA SON TÚ.', demo: TXT_Y };

/** La explicación de una propiedad, o la de la Y. */
export const paginaDe = (p: number): Pagina => {
  if (p === TXT_Y) return PAGINA_Y;
  const { nombre, femenino, explica } = PROPIEDADES[p]!;
  return { titulo: femenino ? `${nombre} / ${femenino}` : nombre, texto: explica, prop: p, demo: p };
};

const PAGINAS: readonly Pagina[] = [
  { titulo: 'LAS REGLAS', texto: 'TRES PALABRAS EN FILA FORMAN UNA REGLA. SI EMPUJAS UNA, LA REGLA SE ROMPE.', demo: 'romper' },
  ...[PROP.TU, PROP.META, PROP.DURO, PROP.EMPUJA, PROP.HUNDE, PROP.MALO, PROP.ABRE, PROP.CIERRA].map(paginaDe),
  PAGINA_Y,
  { titulo: 'LAS PALABRAS PESAN', texto: 'LAS PALABRAS TAMBIÉN SON COSAS: TAPAN EL PASO, SE EMPUJAN UNAS A OTRAS... Y SE HUNDEN.', demo: 'hundir' },
  { titulo: '¡MAGIA!', texto: 'SI UNA COSA ES OTRA COSA, SE TRANSFORMA: LA ROCA ES BANDERA.', demo: 'magia' },
];

/** Dibuja la explicación de una palabra en ese rectángulo. */
export function pintaPagina(l: Lienzo, pag: Pagina, demo: Demo, t: number, x: number, y: number, w: number, h: number): void {
  const bobo = jugador()?.color ?? AMARILLO + BRILLO;
  const cx = x + w / 2;
  const letras = Math.floor((w - 12) / 8);
  const texto = renglones(pag.texto, letras);
  const conFicha = pag.prop !== undefined && h > 150;
  const resto = (conFicha ? 40 : 0) + 34 + texto.length * 11;
  const zoom = Math.max(1, Math.min(3, Math.floor((w - 10) / 96), Math.floor((h - resto) / 32)));
  const total = resto + 32 * zoom;
  let yy = Math.round(y + Math.max(4, (h - total) / 2));
  if (conFicha) {
    l.dibujaGrande(ficha(PROPIEDADES[pag.prop!]!.nombre, palabraProp(pag.prop!), colorDe(palabraProp(pag.prop!), bobo), true), Math.round(cx - 16), yy, 2);
    // El profesor, a un lado, mirando la palabra que toca.
    if (w >= 150) l.dibuja(PROFESOR[t % 4200 < 700 ? 1 : 0]!, Math.round(cx - 62), yy - 1, { bobo });
    yy += 40;
  }
  l.centrado(pag.titulo, cx, yy, CIAN + BRILLO);
  yy += 16;
  const d = demo.dibuja(t, bobo);
  const dx = Math.round(cx - 48 * zoom);
  l.marco(dx - 3, yy - 3, 96 * zoom + 6, 32 * zoom + 6, BLANCO, 1);
  l.dibujaGrande({ ancho: d.ancho, alto: d.alto, px: d.px }, dx, yy, zoom);
  yy += 32 * zoom + 14;
  texto.forEach((r, i) => l.centrado(r, cx, yy + i * 11, BLANCO + BRILLO));
}

export class Palabras implements Escena {
  readonly hondura = 5;
  private readonly app: App;
  private readonly vuelve: () => Escena;
  private i = 0;
  private demo: Demo;

  constructor(app: App, vuelve: () => Escena) {
    this.app = app;
    this.vuelve = vuelve;
    this.demo = new Demo(PAGINAS[0]!.demo, performance.now());
  }

  movida(): boolean { return false; }

  atras(): boolean {
    this.app.ve(this.vuelve());
    return true;
  }

  private pasa(d: number): void {
    this.i = (this.i + d + PAGINAS.length) % PAGINAS.length;
    this.demo = new Demo(PAGINAS[this.i]!.demo, performance.now());
    this.app.sonido.boton();
  }

  desliza(dir: number): void {
    if (dir === 0) this.pasa(-1);
    if (dir === 2) this.pasa(1);
  }

  dibuja(t: number): void {
    const { pantalla: p, ui, sonido } = this.app;
    const { l, ancho: w, alto: h, margen } = p;
    l.borra(NEGRO);
    const pie = 40;
    const ax = margen.izquierda + 6;
    const aw = w - ax - margen.derecha - 6;
    pintaPagina(l, PAGINAS[this.i]!, this.demo, t, ax, margen.arriba, aw, h - margen.arriba - margen.abajo - pie);
    const by = h - margen.abajo - pie + 2;
    const g = 5;
    const bw = Math.floor((aw - 2 * g) / 3);
    const flecha = (id: string, x: number, giro: number, d: number) => {
      const f = ui.cartel(l, { id, x, y: by, w: bw, h: pie - 8, color: VERDE + BRILLO, al: () => this.pasa(d) });
      l.dibuja(icono('arriba'), Math.round(x + bw / 2 - 8), Math.round(by + (pie - 8) / 2 - 8), { giro, tinta: f ? NEGRO : VERDE + BRILLO });
    };
    flecha('antes', ax, 3, -1);
    ui.cartel(l, { id: 'volver', x: ax + bw + g, y: by, w: bw, h: pie - 8, color: BLANCO + BRILLO, texto: 'VOLVER', al: () => { sonido.boton(); this.atras(); } });
    flecha('despues', ax + 2 * (bw + g), 1, 1);
  }
}
