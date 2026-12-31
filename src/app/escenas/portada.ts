// La portada, que hace como que carga de una cinta.

import { COSA } from '../../juego/palabras.ts';
import { AMARILLO, AZUL, BLANCO, BRILLO, CIAN, MAGENTA, NADA, NEGRO, ROJO } from '../../pantalla/colores.ts';
import { COSA_DIBUJO } from '../../pantalla/fichas.ts';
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

/** El nombre del juego: BOBO bien grande, y debajo ERES y la ficha de TÚ. Mide 26 × zoom de alto. */
function logotipo(l: Lienzo, cx: number, y: number, zoom: number, bobo: number): void {
  // Cada letra con su sombra, de abajo arriba.
  const grande = zoom * 2;
  const x = Math.round(cx - (31 * grande) / 2);
  [ROJO + BRILLO, MAGENTA + BRILLO].forEach((c, i) => l.texto('BOBO', x + (2 - i) * 2, y + (2 - i) * 2, c, grande));
  l.texto('BOBO', x, y, bobo, grande);
  const y2 = y + 9 * grande;
  const x2 = Math.round(cx - (55 * zoom) / 2);
  l.texto('ERES', x2, y2, BLANCO + BRILLO, zoom);
  l.caja(x2 + 38 * zoom, y2 - zoom, 18 * zoom, 9 * zoom, MAGENTA + BRILLO);
  l.texto('TÚ', x2 + 40 * zoom, y2, BLANCO + BRILLO, zoom);
}

/** Un trozo de mundo donde Bobo da saltos. */
function paisaje(l: Lienzo, x: number, y: number, w: number, h: number, t: number, bobo: number): void {
  const z = 2;
  const suelo = y + h - 40;
  for (let i = 0; i < 26; i++) {
    // Estrellas repartidas, que tililan de vez en cuando.
    const a = Math.imul(i + 3, 0x9e3779b1) >>> 0;
    const b = Math.imul(i + 11, 0x85ebca6b) >>> 0;
    if ((Math.floor(t / 500) + i) % 7) l.punto(x + ((a >>> 8) % w), y + ((b >>> 8) % Math.max(1, h - 84)), i % 3 ? BLANCO : CIAN + BRILLO);
  }
  for (let j = 0; j < 2; j++) {
    for (let i = x; i < x + w; i += 16 * z) {
      const d = COSA_DIBUJO[COSA.MURO]![0]!;
      for (let b = 0; b < 16; b++) for (let a = 0; a < 16; a++) {
        const c = d.px[b * 16 + a]!;
        if (c !== NADA && i + a * z < x + w) l.caja(i + a * z, suelo + j * 32 + b * z, Math.min(z, x + w - i - a * z), z, c);
      }
    }
  }
  const pon = (cosa: number, cx: number, foto = 0, espejo = false) =>
    l.dibujaGrande(COSA_DIBUJO[cosa]![foto % COSA_DIBUJO[cosa]!.length]!, Math.round(cx - 16), suelo - 32, z, { espejo });
  const f = Math.floor(t / 260);
  pon(COSA.ARBOL, x + 18);
  pon(COSA.PATO, x + w * 0.24, Math.floor(t / 900));
  pon(COSA.RANA, x + w * 0.77, Math.floor(t / 700));
  pon(COSA.BANDERA, x + w - 18, f);
  // Bobo da saltitos entre todos.
  const salto = Math.abs(Math.sin(t / 230));
  const foto = t % 3100 < 140 ? 2 : salto > 0.35 ? 1 : 0;
  l.dibujaGrande(COSA_DIBUJO[COSA.BOBO]![foto]!, Math.round(x + w / 2 - 32), suelo - 64 - Math.round(salto * 14), 4, { bobo });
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
    const m = pasado >= 0 || !p.tumbada ? 14 : 10;
    l.caja(m, m, w - 2 * m, h - 2 * m, NEGRO);

    const bobo = datos.jugadores[datos.actual]?.color ?? AMARILLO + BRILLO;
    const cx = Math.round(w / 2);
    const zoom = Math.max(1, Math.min(3, Math.floor((w - 2 * m - 20) / 64), Math.floor((h - 2 * m) / 66)));
    const altoPaisaje = Math.min(190, Math.round((h - 2 * m) * 0.42) + 10);
    paisaje(l, m, h - m - altoPaisaje, w - 2 * m, altoPaisaje, t, bobo);
    const libre = h - 2 * m - altoPaisaje;
    const y = m + Math.max(6, Math.round((libre - 26 * zoom - 26) / 2));
    logotipo(l, cx, y, zoom, bobo);

    const yt = y + 26 * zoom + Math.max(6, Math.min(24, Math.round((libre - 26 * zoom - 26) / 3)));
    if (pasado >= 0) l.centrado('CARGANDO...', cx, yt, BLANCO + BRILLO);
    else {
      const encendido = flash(t);
      l.caja(cx - 72, yt - 3, 144, 13, encendido ? AMARILLO + BRILLO : NEGRO);
      l.centrado('TOCA PARA EMPEZAR', cx, yt, encendido ? NEGRO : AMARILLO + BRILLO);
    }
  }
}
