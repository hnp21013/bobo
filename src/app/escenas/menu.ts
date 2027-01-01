// El menú de cada jugador: la escuela, las dificultades y los ajustes.

import { DIFICULTADES } from '../../juego/generador/generador.ts';
import { NUM_LECCIONES } from '../../juego/escuela.ts';
import { COSA } from '../../juego/palabras.ts';
import { AMARILLO, BLANCO, BRILLO, CIAN, MAGENTA, NEGRO, ROJO, VERDE } from '../../pantalla/colores.ts';
import { cruz, destello } from '../../pantalla/efectos.ts';
import { COSA_DIBUJO, gestoDe } from '../../pantalla/fichas.ts';
import { anchoFina, anchoTexto, renglones } from '../../pantalla/lienzo.ts';
import { RETRATOS } from '../../pantalla/retratos.ts';
import { ESCUELA } from '../fabrica.ts';
import { cuantas, datos, guarda, jugador, siguiente } from '../guardado.ts';
import { icono, type Icono } from '../interfaz.ts';
import { flash, type App, type Escena } from './base.ts';
import { Juego } from './juego.ts';
import { Jugadores } from './jugadores.ts';
import { Niveles } from './niveles.ts';
import { Palabras } from './palabras.ts';

/** Cómo se presenta cada modo. */
export const MODOS = [
  { modo: ESCUELA, nombre: 'ESCUELA', color: BLANCO + BRILLO, cosa: COSA.BANDERA, lema: 'APRENDE A JUGAR' },
  { modo: 0, nombre: DIFICULTADES[0]!.nombre, color: VERDE + BRILLO, cosa: COSA.FLOR, lema: DIFICULTADES[0]!.lema },
  { modo: 1, nombre: DIFICULTADES[1]!.nombre, color: CIAN + BRILLO, cosa: COSA.PATO, lema: DIFICULTADES[1]!.lema },
  { modo: 2, nombre: DIFICULTADES[2]!.nombre, color: AMARILLO + BRILLO, cosa: COSA.ROBOT, lema: DIFICULTADES[2]!.lema },
  { modo: 3, nombre: DIFICULTADES[3]!.nombre, color: MAGENTA + BRILLO, cosa: COSA.ARANA, lema: DIFICULTADES[3]!.lema },
  { modo: 4, nombre: DIFICULTADES[4]!.nombre, color: ROJO + BRILLO, cosa: COSA.FUEGO, lema: DIFICULTADES[4]!.lema },
] as const;

export const nombreModo = (modo: number): string => MODOS.find((m) => m.modo === modo)!.nombre;
export const colorModo = (modo: number): number => MODOS.find((m) => m.modo === modo)!.color;

export class Menu implements Escena {
  readonly hondura = 2;
  private readonly app: App;

  constructor(app: App) {
    this.app = app;
    // Se van preparando los niveles que le tocan, para que no haya que esperar.
    for (const { modo } of MODOS) {
      const n = siguiente(jugador(), modo);
      if (app.fabrica.existe(modo, n)) app.fabrica.nivel(modo, n).catch(() => {});
    }
  }

  movida(): boolean { return false; }

  atras(): boolean {
    this.app.ve(new Jugadores(this.app));
    return true;
  }

  private juega(modo: number): void {
    const j = jugador();
    const n = siguiente(j, modo);
    this.app.sonido.boton();
    // La escuela se acaba: al terminarla, se puede repetir.
    if (!this.app.fabrica.existe(modo, n)) this.app.ve(new Niveles(this.app, modo));
    else this.app.ve(new Juego(this.app, modo, n));
  }

  dibuja(t: number): void {
    const { pantalla: p, ui, sonido } = this.app;
    const { l, ancho: w, alto: h, margen } = p;
    const j = jugador();
    l.borra(NEGRO);
    const lado = p.tumbada;
    const izq = margen.izquierda;
    const anchoIzq = lado ? Math.min(150, Math.floor(w * 0.34)) : w;

    // Quién juega
    const jx = izq + 6;
    const jy = margen.arriba + 6;
    const jw = anchoIzq - 12;
    const jh = lado ? 86 : 44;
    const lleno = ui.cartel(l, { id: 'jugador', x: jx, y: jy, w: jw, h: jh, color: j.color, al: () => { sonido.boton(); this.atras(); } });
    const tinta = lleno ? NEGRO : BLANCO + BRILLO;
    // Bobo mira a los botones, pestañea y a ratos vuelve a mirarte.
    const k = t % 5800;
    const gesto = k < 160 || (k > 2900 && k < 3060) ? 'parpadea' : k > 1400 && k < 2500 ? 'derecha' : k > 3600 && k < 4400 ? 'contento' : undefined;
    const dibujoBobo = (gesto && gestoDe(COSA.BOBO, gesto)) || COSA_DIBUJO[COSA.BOBO]![0]!;
    const pintaCuenta = (x: number, y: number) => {
      l.dibuja(icono('estrella'), x, y - 4, lleno ? { tinta: NEGRO } : {});
      if (!lleno) cruz(l, x + 11, y, destello((t % 3400) / 560), BLANCO + BRILLO);
      l.texto(String(cuantas(j)), x + 20, y + 1, lleno ? NEGRO : AMARILLO + BRILLO);
    };
    if (lado) {
      const cx = jx + jw / 2;
      l.dibujaGrande(dibujoBobo, Math.round(cx - 16), jy + 8, 2, { bobo: lleno ? NEGRO : j.color });
      l.centrado(j.nombre, cx, jy + 46, tinta);
      pintaCuenta(Math.round(cx - 20), jy + 63);
    } else {
      l.dibujaGrande(dibujoBobo, jx + 8, jy + 6, 2, { bobo: lleno ? NEGRO : j.color });
      const saludo = `¡HOLA, ${j.nombre}!`;
      l.texto(anchoTexto(saludo) < jw - 54 ? saludo : j.nombre, jx + 48, jy + 10, tinta);
      pintaCuenta(jx + 48, jy + 25);
    }

    // Botones de abajo
    const pie: { id: string; icono: Icono; texto: string; al: () => void }[] = [
      // Un solo botón para tres estados: sonido, solo vibración, o nada.
      { id: 'sonido', icono: datos.sonido ? 'sonido' : datos.vibra ? 'vibra' : 'silencio', texto: datos.sonido ? 'SONIDO' : datos.vibra ? 'VIBRACIÓN' : 'SILENCIO', al: () => {
        [datos.sonido, datos.vibra] = datos.sonido ? [false, true] : datos.vibra ? [false, false] : [true, true];
        sonido.activo = datos.sonido;
        sonido.vibra = datos.vibra;
        guarda();
        sonido.boton();
      } },
      { id: 'teclas', icono: 'arriba', texto: datos.teclas ? 'CON TECLAS' : 'CON EL DEDO', al: () => {
        datos.teclas = !datos.teclas;
        guarda();
        sonido.boton();
      } },
      { id: 'palabras', icono: 'pista', texto: 'PALABRAS', al: () => { sonido.boton(); this.app.ve(new Palabras(this.app, () => new Menu(this.app))); } },
    ];
    const px = lado ? izq + 6 : 6;
    const pw = lado ? jw : w - 12;
    const ph = lado ? Math.min(34, Math.floor((h - jy - jh - margen.abajo - 14) / 3) - 4) : 42;
    pie.forEach((b, i) => {
      const caja = lado
        ? { x: px, y: jy + jh + 6 + i * (ph + 4), w: pw, h: ph }
        : { x: px + i * Math.floor((pw + 4) / 3), y: h - margen.abajo - ph - 6, w: Math.floor((pw + 4) / 3) - 4, h: ph };
      const f = ui.cartel(l, { ...caja, id: b.id, color: BLANCO, al: b.al });
      const c = f ? NEGRO : BLANCO + BRILLO;
      if (lado) {
        l.dibuja(icono(b.icono), caja.x + 8, Math.round(caja.y + caja.h / 2 - 8), f ? { tinta: NEGRO } : {});
        l.fina(b.texto, caja.x + 32, Math.round(caja.y + caja.h / 2 - 3), c);
      } else {
        l.dibuja(icono(b.icono), Math.round(caja.x + caja.w / 2 - 8), caja.y + 7, f ? { tinta: NEGRO } : {});
        l.fina(b.texto, Math.round(caja.x + (caja.w - anchoFina(b.texto)) / 2), caja.y + 28, c);
      }
    });

    // Modos
    const mx = lado ? izq + anchoIzq + 2 : 6;
    const mw = (lado ? w - mx - margen.derecha - 6 : w - 12);
    const my = lado ? jy : jy + jh + 8;
    const mh = (lado ? h - margen.abajo - 6 : h - margen.abajo - ph - 12) - my;
    const g = 5;
    const fh = Math.min(56, Math.floor((mh - 5 * g) / 6));
    const y0 = my + Math.max(0, Math.floor((mh - 6 * fh - 5 * g) / 2));
    MODOS.forEach((m, i) => {
      const y = y0 + i * (fh + g);
      const mapa = Math.max(34, Math.min(44, fh));
      const f = ui.cartel(l, { id: `m${m.modo}`, x: mx, y, w: mw - mapa - 4, h: fh, color: m.color, al: () => this.juega(m.modo) });
      const cy = Math.round(y + fh / 2);
      const c = f ? NEGRO : m.color;
      // Con sitio, un retrato de Bobo que se mueve; si no, el dibujo pequeño de siempre.
      const retrato = fh >= 37;
      const tx = mx + (retrato ? 41 : 30);
      if (retrato) {
        const fotos = RETRATOS[m.modo]!;
        // Cada uno a su ritmo, para que no parezca un desfile.
        const cual = Math.floor((t + i * 530) / 620) % (fotos.length + 1) === fotos.length ? 1 : 0;
        l.dibuja(fotos[cual]!, mx + 5, cy - 16, f ? { tinta: NEGRO } : { bobo: j.color });
      } else l.dibuja(COSA_DIBUJO[m.cosa]![0]!, mx + 7, cy - 8, f ? { tinta: NEGRO } : {});
      l.texto(m.nombre, tx, cy - (fh >= 34 ? 9 : 4), c);
      const n = siguiente(j, m.modo);
      const hecho = m.modo === ESCUELA && n > NUM_LECCIONES;
      const nota = hecho ? '¡TERMINADA!' : m.modo === ESCUELA ? `LECCIÓN ${n} DE ${NUM_LECCIONES}` : cuantas(j, m.modo) || n > 1 ? `NIVEL ${n}` : m.lema;
      if (fh >= 34) l.fina(nota, tx, cy + 4, f ? NEGRO : BLANCO + BRILLO);
      // El mapa de niveles
      const g2 = ui.cartel(l, { id: `n${m.modo}`, x: mx + mw - mapa, y, w: mapa, h: fh, color: m.color, al: () => { sonido.boton(); this.app.ve(new Niveles(this.app, m.modo)); } });
      const q = Math.round(mx + mw - mapa / 2);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) l.caja(q + a * 6 - 2, cy + b * 6 - 2, 4, 4, g2 ? NEGRO : m.color);
    });
    if (j.novedad) this.pintaNovedad(t);
  }

  /** A quien ya jugaba con la primera versión se le cuenta, una sola vez, por qué empieza todo de nuevo. */
  private pintaNovedad(t: number): void {
    const { pantalla: p, ui, sonido } = this.app;
    const { l } = p;
    const j = jugador();
    ui.soloLoNuevo();
    const w = Math.min(p.tumbada ? 300 : 212, p.ancho - 12);
    const letras = Math.floor((w - 16) / 8);
    const texto = renglones(`AHORA CADA NIVEL ESCONDE UNA IDEA RARA. HAY QUE PENSAR MUCHO MÁS.${j.antiguas ? ` TUS ${j.antiguas} ESTRELLAS SIGUEN CONTANDO.` : ''}`, letras);
    const dedo = renglones('AL DESLIZAR EL DEDO DAS UN SOLO PASO. SI NO LO SUELTAS, SIGUES ANDANDO.', letras);
    const h = 80 + (texto.length + dedo.length) * 11;
    const x = Math.round((p.ancho - w) / 2);
    const y = Math.round((p.alto - h) / 2);
    l.caja(x - 3, y - 3, w + 6, h + 6, NEGRO);
    l.marco(x, y, w, h, CIAN + BRILLO, 2);
    l.centrado('¡NIVELES NUEVOS!', x + w / 2, y + 11, flash(t) ? AMARILLO + BRILLO : BLANCO + BRILLO);
    texto.forEach((r, i) => l.centrado(r, x + w / 2, y + 27 + i * 11, BLANCO + BRILLO));
    dedo.forEach((r, i) => l.centrado(r, x + w / 2, y + 33 + (texto.length + i) * 11, VERDE + BRILLO));
    ui.cartel(l, { id: 'vamos', x: x + Math.round(w / 2) - 50, y: y + h - 38, w: 100, h: 28, color: VERDE + BRILLO, lleno: true, brilla: true, texto: '¡VAMOS!', al: () => {
      delete j.novedad;
      guarda();
      sonido.reglaNueva();
    } });
  }
}
