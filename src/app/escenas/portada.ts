// La portada, que hace como que carga de una cinta.

import { AMARILLO, AZUL, BRILLO, CIAN, NEGRO, ROJO } from '../../pantalla/colores.ts';
import { portada } from '../../pantalla/portada.ts';
import type { Lienzo } from '../../pantalla/lienzo.ts';
import { datos } from '../guardado.ts';
import { flash, type App, type Escena } from './base.ts';
import { Editor, Jugadores } from './jugadores.ts';
import { Menu } from './menu.ts';

const CARGA = 1100;

/** Rayas del borde al cargar: rojas y cian con el tono guía, azules y amarillas con los datos. */
export function rayas(l: Lienzo, x: number, y: number, w: number, h: number, t: number, datosYa: boolean): void {
  const [a, b] = datosYa ? [AZUL, AMARILLO] : [ROJO, CIAN];
  const alto = datosYa ? 3 : 8;
  let j = -Math.floor((t / 9) % (alto * 2));
  let k = 0;
  while (j < h) {
    const g = datosYa ? alto + ((Math.imul(k + Math.floor(t / 40), 0x9e3779b1) >>> 29) & 3) : alto;
    const y0 = Math.max(0, j);
    l.caja(x, y + y0, w, Math.min(h, j + g) - y0, k % 2 ? a! : b!);
    j += g;
    k++;
  }
}

/** En el navegador de un móvil, quita la barra de direcciones. Instalado ya no hace falta. */
function pantallaCompleta(): void {
  if (!matchMedia('(pointer: coarse)').matches || matchMedia('(display-mode: fullscreen)').matches) return;
  try {
    document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
  } catch { /* se juega igual con la barra */ }
}

export class Portada implements Escena {
  private readonly app: App;
  private cargando = -1;
  private hecho = false;

  constructor(app: App) {
    this.app = app;
  }

  movida(): boolean { return true; }

  private sigue(): void {
    if (this.hecho) return;
    this.hecho = true;
    if (!datos.jugadores.length) this.app.ve(new Editor(this.app, -1));
    else if (datos.jugadores.length === 1) this.app.ve(new Menu(this.app));
    else this.app.ve(new Jugadores(this.app));
  }

  private empieza(): void {
    if (this.cargando >= 0) { this.sigue(); return; }
    this.cargando = performance.now();
    this.app.sonido.cinta(CARGA / 1000, true);
    pantallaCompleta();
  }

  toca(): void { this.empieza(); }
  desliza(): void { this.empieza(); }
  tecla(): boolean { this.empieza(); return true; }
  atras(): boolean { return false; }

  dibuja(t: number): void {
    const { pantalla: p } = this.app;
    const { l, ancho: w, alto: h } = p;
    const pasado = this.cargando >= 0 ? t - this.cargando : -1;
    if (pasado > CARGA) this.sigue();

    if (pasado >= 0) rayas(l, 0, 0, w, h, t, pasado > CARGA / 2);
    else l.borra(AZUL);
    const m = p.margen;
    const borde = Math.min(w, h) >= 208 ? 12 : 8;
    l.caja(borde, borde, w - 2 * borde, h - 2 * borde, NEGRO);
    const inicio = (v: number) => 8 * Math.ceil(Math.max(borde, v) / 8);
    const x = inicio(m.izquierda), y = inicio(m.arriba);
    const ancho = 8 * Math.floor((w - x - Math.max(borde, m.derecha)) / 8);
    const alto = 8 * Math.floor((h - y - Math.max(borde, m.abajo)) / 8);
    const bobo = datos.jugadores[datos.actual]?.color ?? AMARILLO + BRILLO;
    portada(l, x, y, ancho, alto, bobo, t, pasado / CARGA, flash(t));
  }
}
