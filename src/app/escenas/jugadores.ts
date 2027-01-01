// Elegir quién juega, y crear o cambiar un jugador.

import { AMARILLO, BLANCO, BRILLO, CIAN, NEGRO, ROJO, VERDE } from '../../pantalla/colores.ts';
import { COSA } from '../../juego/palabras.ts';
import type { Gesto } from '../../pantalla/dibujos.ts';
import { cruz, destello } from '../../pantalla/efectos.ts';
import { COSA_DIBUJO, gestoDe } from '../../pantalla/fichas.ts';
import type { Lienzo } from '../../pantalla/lienzo.ts';
import { suerte, trama } from '../../pantalla/trama.ts';
import { icono } from '../interfaz.ts';
import { COLORES_BOBO, MAX_JUGADORES, MAX_NOMBRE, cuantas, datos, guarda, jugadorNuevo } from '../guardado.ts';
import { flash, type App, type Escena } from './base.ts';
import { Menu } from './menu.ts';

/** El campo de noche que hay debajo de las fichas de los jugadores, si queda sitio. */
function campo(l: Lienzo, y0: number, w: number, h: number, t: number): void {
  const alto = h - y0;
  if (alto < 70) return;
  const suelo = h - 22;
  for (let k = 0; k < Math.round((w * (alto - 40)) / 900); k++) {
    const [x, y] = [Math.floor(suerte(k, 21) * w), y0 + 10 + Math.floor(suerte(k, 22) * (alto - 62))];
    const late = (t + suerte(k, 23) * 6000) % 6000;
    if (k % 5 === 0) cruz(l, x, y, late < 500 ? destello(late / 500) : 1, BLANCO + BRILLO);
    else if (late > 400) l.punto(x, y, BLANCO + BRILLO);
  }
  // La hierba: briznas desiguales que se pierden en la oscuridad.
  for (let x = 0; x < w; x++) {
    const brizna = Math.floor(suerte(x >> 1, 24) * 5) + (x % 2 ? 0 : 1);
    for (let y = suelo - brizna; y < h; y++) if (y < suelo + 4 || trama(x, y) > (y - suelo) / 22) l.punto(x, y, VERDE + BRILLO);
  }
  const pon = (cosa: number, x: number, gesto: Gesto | undefined = undefined, sube = 0, espejo = false) =>
    l.dibujaGrande((gesto && gestoDe(cosa, gesto)) || COSA_DIBUJO[cosa]![0]!, Math.round(x - 16), suelo - 31 - sube, 2, { espejo });
  const k = t % 5200;
  pon(COSA.ARBOL, w * 0.13);
  pon(COSA.SETA, w * 0.37, k > 2200 && k < 2350 ? 'parpadea' : undefined);
  pon(COSA.RANA, w * 0.62, k < 150 ? 'parpadea' : k > 3600 && k < 4200 ? 'contento' : undefined, k > 3600 && k < 4200 ? Math.round(Math.sin(((k - 3600) / 600) * Math.PI) * 14) : 0);
  pon(COSA.FLOR, w * 0.87);
}

export class Jugadores implements Escena {
  readonly hondura = 1;
  private readonly app: App;

  constructor(app: App) {
    this.app = app;
  }

  movida(): boolean { return false; }
  atras(): boolean { return false; }

  dibuja(t: number): void {
    const { pantalla: p, ui, sonido } = this.app;
    const { l, ancho: w, alto: h, margen } = p;
    l.borra(NEGRO);
    const y0 = 10 + margen.arriba;
    l.centrado('¿QUIÉN JUEGA?', w / 2, y0, CIAN + BRILLO);

    const huecos = Math.min(MAX_JUGADORES, datos.jugadores.length + 1);
    const cols = p.tumbada ? huecos : huecos > 2 ? 2 : 1;
    const filas = Math.ceil(huecos / cols);
    const g = 8;
    const libre = h - y0 - 24 - margen.abajo;
    const cw = Math.min(150, Math.floor((w - g * (cols + 1)) / cols));
    const ch = Math.min(130, Math.floor((libre - g * (filas - 1)) / filas));
    const x0 = Math.round((w - cols * cw - (cols - 1) * g) / 2);
    const yy = y0 + 20 + Math.max(0, Math.round((libre - filas * ch - (filas - 1) * g) / 3));

    campo(l, yy + filas * ch + (filas - 1) * g, w, h, t);
    for (let i = 0; i < huecos; i++) {
      const x = x0 + (i % cols) * (cw + g);
      const y = yy + Math.floor(i / cols) * (ch + g);
      const j = datos.jugadores[i];
      const cx = x + cw / 2;
      if (!j) {
        const lleno = ui.cartel(l, { id: 'nuevo', x, y, w: cw, h: ch, color: BLANCO, al: () => { sonido.boton(); this.app.ve(new Editor(this.app, -1)); } });
        l.centrado('+', cx, y + ch / 2 - 18, lleno ? NEGRO : BLANCO + BRILLO, 2);
        l.centrado('NUEVO', cx, y + ch / 2 + 6, lleno ? NEGRO : BLANCO + BRILLO);
        continue;
      }
      const lleno = ui.cartel(l, {
        id: `j${i}`, x, y, w: cw, h: ch, color: j.color,
        al: () => { sonido.boton(); datos.actual = i; guarda(); this.app.ve(new Menu(this.app)); },
      });
      const zoom = ch >= 100 ? 3 : 2;
      const arriba = y + Math.max(8, Math.round((ch - 16 * zoom - 30) / 2));
      // Cada uno a lo suyo: uno pestañea, otro da un salto, otro mira a su hermano.
      const k = (t + i * 1900) % 7600;
      const salto = k > 5200 && k < 6000 ? Math.abs(Math.sin(((k - 5200) / 400) * Math.PI)) : 0;
      const gesto = k < 160 || (k > 2600 && k < 2760) ? 'parpadea' : salto || lleno ? 'contento' : k > 3400 && k < 4300 ? (i % cols ? 'arriba' : 'derecha') : undefined;
      l.dibujaGrande((gesto && gestoDe(0, gesto)) || COSA_DIBUJO[0]![0]!, Math.round(cx - 8 * zoom), arriba - Math.round(salto * 7), zoom, { bobo: lleno ? NEGRO : j.color });
      l.centrado(j.nombre, cx, arriba + 16 * zoom + 7, lleno ? NEGRO : BLANCO + BRILLO);
      const n = String(cuantas(j));
      const an = 12 + n.length * 8;
      l.dibuja(icono('estrella'), Math.round(cx - an / 2 - 6), arriba + 16 * zoom + 16, lleno ? { tinta: NEGRO } : {});
      l.texto(n, Math.round(cx - an / 2 + 13), arriba + 16 * zoom + 21, lleno ? NEGRO : AMARILLO + BRILLO);
      // Lápiz para cambiar el nombre o el color.
      ui.registra({ id: `e${i}`, x: x + cw - 28, y, w: 28, h: 28, al: () => { sonido.boton(); this.app.ve(new Editor(this.app, i)); } });
      l.dibuja(icono('lapiz'), x + cw - 21, y + 5, lleno ? { tinta: NEGRO } : {});
    }
  }
}

const TECLADO = ['ABCDEFG', 'HIJKLMN', 'ÑOPQRST', 'UVWXYZ´'];
/** Cada vocal con su tilde, y al revés. */
const TILDE: Record<string, string> = { A: 'Á', E: 'É', I: 'Í', O: 'Ó', U: 'Ú', Á: 'A', É: 'E', Í: 'I', Ó: 'O', Ú: 'U' };

export class Editor implements Escena {
  readonly hondura = 2;
  private readonly app: App;
  /** Puesto del jugador que se cambia, o -1 si es nuevo. */
  private readonly cual: number;
  private nombre: string;
  private color: number;
  private seguro = false;
  /** Bobo se alegra con cada letra. */
  private alegre = -1e9;

  constructor(app: App, cual: number) {
    this.app = app;
    this.cual = cual;
    const j = datos.jugadores[cual];
    this.nombre = j?.nombre ?? '';
    const usados = datos.jugadores.map((q) => q.color);
    this.color = j?.color ?? COLORES_BOBO.find((c) => !usados.includes(c)) ?? COLORES_BOBO[0];
  }

  movida(t: number): boolean { return t < this.alegre + 320; }

  atras(): boolean {
    if (!datos.jugadores.length) return false;
    this.app.ve(new Jugadores(this.app));
    return true;
  }

  private escribe(letra: string): void {
    if ([...this.nombre].length >= MAX_NOMBRE) { this.app.sonido.tope(); return; }
    this.nombre += letra;
    this.alegre = performance.now();
    this.app.sonido.boton();
  }

  /** Pone o quita la tilde de la última letra: LUCI ´ A. */
  private acentua(): void {
    const letras = [...this.nombre];
    const nueva = TILDE[letras[letras.length - 1] ?? ''];
    if (!nueva) { this.app.sonido.tope(); return; }
    letras[letras.length - 1] = nueva;
    this.nombre = letras.join('');
    this.app.sonido.boton();
  }

  private borra(): void {
    this.nombre = [...this.nombre].slice(0, -1).join('');
    this.app.sonido.boton();
  }

  private listo(): void {
    if (!this.nombre) { this.app.sonido.tope(); return; }
    this.app.sonido.reglaNueva();
    const j = datos.jugadores[this.cual];
    if (j) {
      j.nombre = this.nombre;
      j.color = this.color;
    } else {
      datos.jugadores.push(jugadorNuevo(this.nombre, this.color));
      datos.actual = datos.jugadores.length - 1;
    }
    guarda();
    this.app.ve(j ? new Jugadores(this.app) : new Menu(this.app));
  }

  private quita(): void {
    if (!this.seguro) {
      this.seguro = true;
      this.app.sonido.tope();
      return;
    }
    datos.jugadores.splice(this.cual, 1);
    datos.actual = 0;
    datos.partida = null;
    guarda();
    this.app.sonido.muere();
    this.app.ve(datos.jugadores.length ? new Jugadores(this.app) : new Editor(this.app, -1));
  }

  tecla(k: string): boolean {
    if (k === 'Enter') this.listo();
    else if (k === 'Backspace') this.borra();
    else if (/^[a-zñáéíóúA-ZÑÁÉÍÓÚ]$/.test(k)) this.escribe(k.toUpperCase());
    else if (k === '´' || k === "'") this.acentua();
    else return k === ' ';
    return true;
  }

  dibuja(t: number): void {
    const { pantalla: p, ui } = this.app;
    const { l, ancho: w, alto: h, margen } = p;
    l.borra(NEGRO);
    const t0 = p.tumbada;
    // En horizontal: a la izquierda el nombre y el color; a la derecha el teclado.
    const izq = t0 ? { x: margen.izquierda, w: Math.floor(w * 0.42) } : { x: 0, w };
    const cx = izq.x + izq.w / 2;
    let y = 10 + margen.arriba;
    l.centrado(t0 ? '¿TU NOMBRE?' : '¿CÓMO TE LLAMAS?', cx, y, CIAN + BRILLO);
    y += 18;

    const zoom = t0 || h < 400 ? 2 : 3;
    const f = (t - this.alegre) / 260;
    const bota = f < 1 ? Math.round(Math.sin(f * Math.PI) * 4) : 0;
    const cara = f < 1 ? gestoDe(0, 'contento')! : COSA_DIBUJO[0]![t % 2600 < 160 ? 2 : 0]!;
    l.dibujaGrande(cara, Math.round(cx - 8 * zoom), y - bota, zoom, { bobo: this.color });
    y += 16 * zoom + 8;

    // El nombre, con un cursor que parpadea.
    const letras = [...this.nombre];
    const an = MAX_NOMBRE * 12 + 12;
    l.marco(Math.round(cx - an / 2), y, an, 20, BLANCO);
    letras.forEach((c, i) => l.texto(c, Math.round(cx - an / 2) + 7 + i * 12, y + 6, BLANCO + BRILLO));
    if (letras.length < MAX_NOMBRE) {
      const x = Math.round(cx - an / 2) + 6 + letras.length * 12;
      if (flash(t)) l.caja(x, y + 5, 8, 10, this.color);
    }
    y += 28;

    const lado = Math.min(26, Math.floor((izq.w - 20) / 6) - 4);
    const fx = Math.round(cx - (6 * (lado + 4) - 4) / 2);
    COLORES_BOBO.forEach((c, i) => {
      const x = fx + i * (lado + 4);
      ui.registra({ id: `c${c}`, x: x - 2, y: y - 3, w: lado + 4, h: lado + 6, al: () => { this.color = c; this.alegre = performance.now(); this.app.sonido.boton(); } });
      l.caja(x, y, lado, lado, c);
      if (c === this.color) {
        l.marco(x - 2, y - 2, lado + 4, lado + 4, BLANCO + BRILLO);
        l.dibuja(COSA_DIBUJO[0]![0]!, Math.round(x + lado / 2 - 8), Math.round(y + lado / 2 - 8), { bobo: NEGRO });
      }
    });
    y += lado + 12;

    // Teclado de goma.
    const der = t0 ? { x: izq.x + izq.w, y: 8 + margen.arriba, w: w - izq.x - izq.w - margen.derecha } : { x: 0, y, w };
    const g = 3;
    const altoBotones = 30;
    const tw = Math.floor((der.w - 12 - 6 * g) / 7);
    const libre = h - margen.abajo - der.y - altoBotones - 14;
    const th = Math.max(20, Math.min(52, Math.floor((libre - 3 * g) / 4)));
    const kx = Math.round(der.x + (der.w - 7 * tw - 6 * g) / 2);
    ui.carcasa(l, der.x, der.y - 4, der.w, h - der.y + 4);
    TECLADO.forEach((fila, f) => [...fila].forEach((c, i) => {
      const b = { x: kx + i * (tw + g), y: der.y + f * (th + g), w: tw, h: th };
      if (c === '´') ui.tecla(l, { ...b, id: 'tilde', letra: 'Á', al: () => this.acentua() });
      else ui.tecla(l, { ...b, id: `k${c}`, letra: c, al: () => this.escribe(c) });
    }));

    // Borrar, quitar (si ya existía) y listo.
    const by = der.y + 4 * (th + g) + 5;
    const puede = this.nombre.length > 0;
    const existe = this.cual >= 0;
    const bh = altoBotones - 4;
    const bw = Math.floor((der.w - 12 - (existe ? 10 : 5)) / (existe ? 3 : 2));
    let bx = der.x + 6;
    ui.tecla(l, { id: 'borrar', x: bx, y: by, w: bw, h: bh, icono: 'deshacer', rotulo: 'BORRAR', al: () => this.borra() });
    bx += bw + 5;
    if (existe) {
      ui.cartel(l, { id: 'quitar', x: bx, y: by, w: bw, h: bh, color: ROJO + BRILLO, lleno: this.seguro, texto: this.seguro ? '¿SÍ?' : 'QUITAR', al: () => this.quita() });
      bx += bw + 5;
    }
    ui.cartel(l, { id: 'listo', x: bx, y: by, w: bw, h: bh, color: puede ? VERDE + BRILLO : BLANCO, lleno: puede, brilla: puede, texto: '¡LISTO!', al: () => this.listo() });
  }
}
