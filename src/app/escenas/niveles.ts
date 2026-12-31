// El mapa de niveles de un modo. No se acaba nunca (salvo la escuela) y se puede saltar a cualquiera.

import { AMARILLO, BLANCO, BRILLO, NEGRO } from '../../pantalla/colores.ts';
import { ESCUELA } from '../fabrica.ts';
import { cuantas, estrella, jugador, siguiente } from '../guardado.ts';
import { icono } from '../interfaz.ts';
import { flash, type App, type Escena } from './base.ts';
import { Juego } from './juego.ts';
import { Menu, colorModo, nombreModo } from './menu.ts';

export class Niveles implements Escena {
  private readonly app: App;
  private readonly modo: number;
  private pagina: number;
  private porPagina = 20;
  private colocada = false;

  constructor(app: App, modo: number) {
    this.app = app;
    this.modo = modo;
    this.pagina = 0;
  }

  movida(): boolean { return false; }

  atras(): boolean {
    this.app.ve(new Menu(this.app));
    return true;
  }

  private pasa(d: number): void {
    const nueva = this.pagina + d;
    if (nueva < 0 || !this.app.fabrica.existe(this.modo, nueva * this.porPagina + 1)) { this.app.sonido.tope(); return; }
    this.pagina = nueva;
    this.app.sonido.boton();
  }

  desliza(dir: number): void {
    if (dir === 0) this.pasa(-1);
    if (dir === 2) this.pasa(1);
  }

  dibuja(t: number): void {
    const { pantalla: p, ui, fabrica, sonido } = this.app;
    const { l, ancho: w, alto: h, margen } = p;
    const color = colorModo(this.modo);
    const j = jugador();
    const toca = siguiente(j, this.modo);
    l.borra(NEGRO);

    const arriba = margen.arriba + 6;
    const pie = 40;
    const cols = p.tumbada ? 8 : 4;
    const g = 5;
    const ax = margen.izquierda + 6;
    const aw = w - ax - margen.derecha - 6;
    const lado = Math.floor((aw - (cols - 1) * g) / cols);
    const libre = h - margen.abajo - pie - arriba - 34;
    const alto = Math.min(lado, 46);
    const filas = Math.max(2, Math.floor((libre + g) / (alto + g)));
    if (this.porPagina !== cols * filas || !this.colocada) {
      this.porPagina = cols * filas;
      if (!this.colocada) this.pagina = Math.floor(((this.modo === ESCUELA && !fabrica.existe(this.modo, toca) ? 1 : toca) - 1) / this.porPagina);
      this.colocada = true;
    }

    l.centrado(nombreModo(this.modo), w / 2, arriba + 2, color);
    const hechos = String(cuantas(j, this.modo));
    l.dibuja(icono('estrella'), Math.round(w / 2 - (hechos.length * 8 + 18) / 2), arriba + 11);
    l.texto(hechos, Math.round(w / 2 - (hechos.length * 8 + 18) / 2) + 19, arriba + 16, AMARILLO + BRILLO);

    for (let i = 0; i < this.porPagina; i++) {
      const n = this.pagina * this.porPagina + i + 1;
      if (!fabrica.existe(this.modo, n)) break;
      const x = ax + (i % cols) * (lado + g);
      const y = arriba + 32 + Math.floor(i / cols) * (alto + g);
      const e = estrella(j, this.modo, n);
      const ahora = n === toca;
      const lleno = ui.cartel(l, {
        id: `v${n}`, x, y, w: lado, h: alto, color: e || ahora ? color : BLANCO, lleno: ahora && flash(t),
        al: () => { sonido.boton(); this.app.ve(new Juego(this.app, this.modo, n)); },
      });
      l.centrado(String(n), x + lado / 2, y + (e ? 6 : Math.round(alto / 2) - 4), lleno ? NEGRO : BLANCO + BRILLO);
      // Estrella de oro si fue sin pistas; blanca si hubo ayuda.
      if (e) l.dibuja(icono('estrella'), Math.round(x + lado / 2 - 8), y + alto - 21, lleno ? { tinta: NEGRO } : e === 1 ? { tinta: BLANCO } : {});
    }

    const by = h - margen.abajo - pie + 2;
    const bw = Math.floor((aw - 2 * g) / 3);
    const flecha = (id: string, x: number, giro: number, al: () => void, hay: boolean) => {
      const f = ui.cartel(l, { id, x, y: by, w: bw, h: pie - 8, color: hay ? color : BLANCO, al });
      l.dibuja(icono('arriba'), Math.round(x + bw / 2 - 8), Math.round(by + (pie - 8) / 2 - 8), { giro, tinta: f ? NEGRO : hay ? color : BLANCO });
    };
    flecha('antes', ax, 3, () => this.pasa(-1), this.pagina > 0);
    ui.cartel(l, { id: 'volver', x: ax + bw + g, y: by, w: bw, h: pie - 8, color: BLANCO + BRILLO, texto: 'MENÚ', al: () => { sonido.boton(); this.atras(); } });
    flecha('despues', ax + 2 * (bw + g), 1, () => this.pasa(1), fabrica.existe(this.modo, (this.pagina + 1) * this.porPagina + 1));
  }
}
