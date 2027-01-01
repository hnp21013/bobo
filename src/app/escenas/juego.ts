// La pantalla donde se juega.

import { describe } from '../../juego/describe.ts';
import { NUM_LECCIONES, leccion } from '../../juego/escuela.ts';
import { DIFICULTADES } from '../../juego/generador/generador.ts';
import {
  MUERTO, S_ABIERTO, S_EMPUJON, S_HUNDIDO, S_MUERTE, S_TRANSFORMA, type Dir, type Regla,
} from '../../juego/motor.ts';
import { marcaDe, type Nivel } from '../../juego/nivel.ts';
import { PROP, TXT_PROP, TXT_Y, esPalabra, palabraProp } from '../../juego/palabras.ts';
import { Partida, type Cambio } from '../../juego/partida.ts';
import { Consejero, type Consejo, type Pista } from '../../juego/pista.ts';
import { temaDe, type Tema } from '../../juego/temas.ts';
import {
  AMARILLO, BLANCO, BRILLO, CIAN, MAGENTA, NEGRO, ROJO, VERDE,
} from '../../pantalla/colores.ts';
import { LADO, colorDe } from '../../pantalla/fichas.ts';
import { anchoFina, renglones, type Lienzo } from '../../pantalla/lienzo.ts';
import { enciende, pintaTablero, vistaDe, type Vista } from '../../pantalla/tablero.ts';
import { ESCUELA } from '../fabrica.ts';
import { apuntaVictoria, datos, guarda, jugador, rastroDe, siguiente as siguienteDe } from '../guardado.ts';
import { ARCOIRIS, icono } from '../interfaz.ts';
import type { Hueco } from '../pantalla.ts';
import { flash, type App, type Escena } from './base.ts';
import { Demo } from './demo.ts';
import { Menu, colorModo, nombreModo } from './menu.ts';
import { Palabras, paginaDe, pintaPagina } from './palabras.ts';
import { rayas } from './portada.ts';

const DURA_PASO = 105;
const DURA_PRISA = 60;
const DURA_CARGA = 420;
const TARDA_CARTEL = 1150;
/** Pensar lleva su rato: hasta pasado este tiempo sin tocar nada no se ofrece ayuda. */
const PENSANDO_MUCHO = 180000;

const ANIMOS = ['¡MUY BIEN!', '¡GENIAL!', '¡BRAVO!', '¡OLÉ!', '¡QUÉ CRACK!', '¡TOMA YA!', '¡FENOMENAL!', '¡ASÍ SE HACE!', '¡VAYA COCO!'];
const HACIA = ['LA DERECHA', 'ABAJO', 'LA IZQUIERDA', 'ARRIBA'] as const;

interface Animacion {
  vista: Vista;
  /** Casilla de la que viene cada objeto. */
  desde: ArrayLike<number>;
  empieza: number;
  dura: number;
  alAcabar: () => void;
}

interface Mota { x: number; y: number; vx: number; vy: number; color: number; hasta: number; grande: number }

type Cuadro = 'nada' | 'pausa' | 'palabra' | 'ganado';

/** Victorias seguidas casi sin ayuda en cada modo, para proponer algo más difícil. Solo dura lo que la sesión. */
const rachas = new Map<string, number>();

export class Juego implements Escena {
  private readonly app: App;
  private readonly modo: number;
  private readonly numero: number;
  private nivel: Nivel | null = null;
  private partida!: Partida;
  private tema!: Tema;
  private ayuda = '';

  private readonly llegada = performance.now();
  private entrada = 0; // cuándo empezó a aparecer el tablero
  private anim: Animacion | null = null;
  private golpe: { dir: Dir; t: number } | null = null;
  private cola: Dir[] = [];
  private motas: Mota[] = [];
  private brillo: { reglas: Regla[]; hasta: number } | null = null;
  private pie = 0;
  private miraIzquierda = false;

  private mensaje: { texto: string; hasta: number } | null = null;
  private pista: { celdas: number[]; objeto: number; dir: Dir } | null = null;
  private pensando = false;
  /** Cuántas pistas de las de pensar se han dado ya. */
  private ideasDichas = 0;
  private consejero!: Consejero;
  /** Hasta cuántos pasos hay que deshacer para que se pueda volver a ganar. */
  private deshacerHasta = -1;
  private ultimoToque = performance.now();

  private cuadro: Cuadro = 'nada';
  private demo: Demo | null = null;
  private palabraNueva = -1;
  private ganadoEn = 0;
  private animo = '';
  private propone = false;
  private zonaTablero: Hueco & { celda: number } = { x: 0, y: 0, w: 1, h: 1, celda: 1 };
  private mensajeEncima = false;

  constructor(app: App, modo: number, numero: number) {
    this.app = app;
    this.modo = modo;
    this.numero = numero;
    jugador().ultimo[modo] = numero;
    guarda();
    app.sonido.cinta(DURA_CARGA / 1000, false);
    app.fabrica.nivel(modo, numero).then((n) => this.prepara(n), () => {
      this.mensaje = { texto: 'ALGO HA FALLADO. PRUEBA CON OTRO NIVEL.', hasta: Infinity };
    });
  }

  private prepara(nivel: Nivel): void {
    this.nivel = nivel;
    this.tema = temaDe(nivel.tema);
    this.partida = new Partida(nivel);
    this.consejero = new Consejero(nivel);
    if (this.modo === ESCUELA) this.ayuda = leccion(this.numero).ayuda;
    const rastro = rastroDe(datos.partida, datos.actual, this.modo, this.numero, marcaDe(nivel));
    if (rastro) {
      this.partida.repite(rastro);
      if (this.partida.ganada) this.partida.reinicia();
    }
    this.entrada = Math.max(performance.now(), this.llegada + DURA_CARGA);
    this.app.fabrica.adelanta(this.modo, this.numero);
    this.buscaPalabraNueva();
  }

  /** Si sale una palabra que este jugador no conoce, se le explica antes de empezar. */
  private buscaPalabraNueva(): void {
    if (this.modo === ESCUELA) return;
    const { vistas } = jugador();
    const orden = [PROP.EMPUJA, PROP.HUNDE, PROP.MALO, PROP.ABRE, PROP.CIERRA, PROP.DURO, TXT_Y];
    const p = orden.find((q) => !vistas.includes(q) && this.nivel!.tipo.includes(q === TXT_Y ? TXT_Y : palabraProp(q)));
    if (p === undefined) return;
    vistas.push(p);
    guarda();
    this.palabraNueva = p;
    this.demo = new Demo(p, this.entrada);
    this.cuadro = 'palabra';
  }

  // ------------------------------------------------------------------ jugar

  private get lista(): boolean {
    return this.nivel !== null && performance.now() >= this.entrada && this.cuadro === 'nada';
  }

  desliza(dir: Dir): void {
    if (!this.lista || this.partida.ganada) return;
    this.ultimoToque = performance.now();
    if (this.cola.length < 2) this.cola.push(dir);
    if (!this.anim) this.siguientePaso();
  }

  private siguientePaso(): void {
    const dir = this.cola.shift();
    if (dir === undefined || this.partida.ganada) return;
    const ahora = performance.now();
    if (dir === 0) this.miraIzquierda = false;
    if (dir === 2) this.miraIzquierda = true;
    if (this.partida.perdida) {
      this.app.sonido.tope();
      return;
    }
    const c = this.partida.mueve(dir);
    this.pista = null;
    if (!c) {
      this.golpe = { dir, t: ahora };
      this.app.sonido.tope();
      this.siguientePaso();
      return;
    }
    if (this.mensaje && this.mensaje.hasta !== Infinity) this.mensaje = null;
    this.pie++;
    if (c.sucesos & S_EMPUJON) this.app.sonido.empuja();
    else this.app.sonido.paso();
    this.recuerda();
    this.anima(c.antes, c.despues, c.tumba, () => this.trasPaso(c));
  }

  /** Mueve los dibujos de un tablero al otro. */
  private anima(antes: Uint8Array, despues: Uint8Array, tumba: Uint8Array | null, alAcabar: () => void): void {
    const n = antes.length / 2;
    const { ancho, alto } = this.nivel!;
    const pos = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const a = antes[n + i]!;
      const d = despues[n + i]!;
      pos[i] = a === MUERTO ? MUERTO : d !== MUERTO ? d : tumba ? tumba[i]! : MUERTO;
    }
    // Mientras se mueven, solo lucen las frases que no han cambiado.
    const clave = (r: Regla) => r.celdas.join();
    const siguen = new Set(this.partida.motor.reglas().map(clave));
    const previas = this.reglasDe(antes).filter((r) => siguen.has(clave(r)));
    this.anim = {
      vista: { ancho, alto, tipo: antes.slice(0, n), pos, reglas: previas },
      desde: antes.slice(n), empieza: performance.now(), dura: this.cola.length ? DURA_PRISA : DURA_PASO, alAcabar,
    };
  }

  private reglasDe(estado: Uint8Array): Regla[] {
    const { motor } = this.partida;
    const ahora = motor.estado.slice();
    motor.carga(estado);
    const reglas = motor.reglas();
    motor.carga(ahora);
    return reglas;
  }

  /** Lo que se ve y se oye cuando las piezas llegan a su sitio. */
  private trasPaso(c: Cambio): void {
    const { sonido } = this.app;
    const n = c.antes.length / 2;
    const bobo = jugador().color;
    for (let i = 0; i < n; i++) {
      if (c.antes[n + i] !== MUERTO && c.despues[n + i] === MUERTO) {
        this.salpica(c.tumba[i]!, colorDe(c.antes[i]!, bobo) + BRILLO, 9);
      } else if (c.antes[i] !== c.despues[i]) {
        this.salpica(c.despues[n + i]!, BLANCO + BRILLO, 7);
      }
    }
    if (this.partida.ganada) { this.gana(c); return; }

    if (c.nuevas.length) this.brillo = { reglas: c.nuevas, hasta: performance.now() + 600 };
    if (c.sucesos & S_TRANSFORMA) sonido.transforma();
    else if (c.sucesos & S_MUERTE || this.partida.perdida) sonido.muere();
    else if (c.sucesos & S_HUNDIDO) sonido.hunde();
    else if (c.sucesos & S_ABIERTO) sonido.abre();
    else if (c.nuevas.length) sonido.reglaNueva();
    else if (c.rotas.length) sonido.reglaRota();

    if (this.partida.perdida) {
      const roto = c.rotas.some((r) => r.objeto === TXT_PROP + PROP.TU);
      this.mensaje = {
        texto: roto ? '¡UY! AHORA NO ERES NADIE. PULSA DESHACER.' : '¡UY! TE HAS QUEDADO SIN NADIE. PULSA DESHACER.', hasta: Infinity,
      };
    }
    if (this.deshacerHasta >= 0) this.deshacerHasta = -1;
    this.siguientePaso();
  }

  private salpica(celda: number, color: number, cuantas: number): void {
    const { ancho } = this.nivel!;
    const x = (celda % ancho) * LADO + 8;
    const y = Math.floor(celda / ancho) * LADO + 8;
    const t = performance.now();
    for (let i = 0; i < cuantas; i++) {
      const a = Math.random() * 2 * Math.PI;
      const v = 20 + Math.random() * 45;
      this.motas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, color, hasta: t + 260 + Math.random() * 260, grande: 2 });
    }
  }

  deshaz(): void {
    if (!this.nivel || this.cuadro !== 'nada' || this.partida.ganada) return;
    this.ultimoToque = performance.now();
    this.cola = [];
    const antes = this.partida.deshace();
    if (!antes) { this.app.sonido.tope(); return; }
    this.app.sonido.deshace();
    this.pista = null;
    this.brillo = null;
    if (!this.partida.perdida) this.mensaje = null;
    if (this.deshacerHasta >= 0 && this.partida.pasos <= this.deshacerHasta) {
      this.deshacerHasta = -1;
      this.mensaje = { texto: '¡AHORA SÍ! DESDE AQUÍ SE PUEDE GANAR.', hasta: performance.now() + 5000 };
    }
    this.recuerda();
    this.anima(antes, this.partida.estado(), null, () => {});
  }

  private reinicia(): void {
    if (!this.nivel || this.cuadro === 'palabra') return;
    this.app.sonido.boton();
    this.partida.reinicia();
    this.anim = null;
    this.cola = [];
    this.pista = null;
    this.mensaje = null;
    this.deshacerHasta = -1;
    this.motas = [];
    this.cuadro = 'nada';
    this.entrada = performance.now() - 260;
    this.recuerda();
  }

  private recuerda(): void {
    const { rastro } = this.partida;
    datos.partida = rastro ? { jugador: datos.actual, modo: this.modo, numero: this.numero, rastro, marca: marcaDe(this.nivel!) } : null;
    guarda();
  }

  // ------------------------------------------------------------------ pistas

  private async pidePista(): Promise<void> {
    if (!this.lista || this.pensando || this.partida.ganada) return;
    if (this.partida.perdida) { this.app.sonido.tope(); return; }
    this.app.sonido.boton();
    this.ultimoToque = performance.now();
    const estado = this.partida.estado();
    let r: Pista | null = null;
    if (!this.consejero.consejo(estado)) {
      this.pensando = true;
      const pasos = this.partida.rastro;
      this.mensaje = { texto: 'BOBO ESTÁ PENSANDO...', hasta: Infinity };
      try {
        r = await this.app.fabrica.pista(this.nivel!, estado, [...this.partida.atras()]);
      } catch {
        r = { tipo: 'ni idea' };
      }
      this.pensando = false;
      if (this.partida.rastro !== pasos) { this.mensaje = null; return; } // se ha movido mientras tanto
      if (r.tipo === 'plan') this.consejero.aprende(estado, r.pasos);
    }
    this.app.sonido.pista();
    const consejo = this.consejero.consejo(estado);
    // Primero, algo en lo que pensar. No dice qué empujar, y por eso no quita la estrella de oro. Van numeradas
    // para que se sepa cuándo se acaban las que son gratis.
    const { consejos } = this.nivel!;
    const idea = consejo && !this.partida.pistas ? consejos[this.ideasDichas] : undefined;
    if (idea) {
      this.ideasDichas++;
      this.mensaje = { texto: consejos.length > 1 ? `IDEA ${this.ideasDichas} DE ${consejos.length}: ${idea}` : idea, hasta: Infinity };
    } else if (consejo) {
      this.partida.pistas++;
      this.explica(consejo);
    } else if (r?.tipo === 'atasco') {
      this.deshacerHasta = this.partida.pasos - r.deshacer;
      this.mensaje = {
        texto: this.deshacerHasta <= 0 ? 'ASÍ YA NO SE PUEDE GANAR. ¡EMPIEZA DE NUEVO!'
          : r.deshacer === 1 ? 'ASÍ YA NO SE PUEDE GANAR. DESHAZ UN PASO.' : `ASÍ YA NO SE PUEDE GANAR. DESHAZ ${r.deshacer} PASOS.`,
        hasta: Infinity,
      };
    } else {
      this.mensaje = { texto: '¡UF! ESTE ES DIFÍCIL HASTA PARA MÍ. PRUEBA A EMPEZAR DE NUEVO.', hasta: performance.now() + 6000 };
    }
  }

  /** Dibuja y cuenta lo siguiente que hay que hacer. */
  private explica({ pasos, dir, gana, varios }: Consejo): void {
    const { motor } = this.partida;
    const { ancho, celdas } = motor;
    const tus: number[] = [];
    for (let i = 0; i < motor.n; i++) if (motor.pos[i] !== MUERTO && motor.props[motor.tipo[i]!]! & 1) tus.push(motor.pos[i]!);
    const hacia = HACIA[dir];
    if (varios) {
      // Se señala a uno que tenga sitio para moverse; los demás van detrás.
      const quien = tus.find((c) => motor.vecino[dir * celdas + c] !== MUERTO) ?? tus[0]!;
      this.pista = { celdas: [], objeto: quien, dir };
      this.mensaje = { texto: `${gana ? '¡YA CASI ESTÁ! ' : ''}${pasos.length === 1 ? 'UN PASO' : `${pasos.length} PASOS`} HACIA ${hacia}.`, hasta: Infinity };
      return;
    }
    let c = tus[0]!;
    const paso = [1, ancho, -1, -ancho] as const;
    const camino: number[] = [];
    for (const d of pasos.slice(0, -1)) camino.push((c += paso[d]));
    const objeto = c + paso[dir];
    this.pista = { celdas: camino, objeto: objeto >= 0 && objeto < celdas ? objeto : c, dir };
    const hay = this.partida.en(objeto);
    this.mensaje = {
      texto: gana && !hay.length ? '¡YA CASI ESTÁ!'
        : gana && !hay.some(esPalabra) ? '¡YA CASI ESTÁ! VE HACIA DONDE PARPADEA.'
          : hay.length ? `EMPUJA HACIA ${hacia} LO QUE PARPADEA.` : `VE HACIA ${hacia}.`,
      hasta: Infinity,
    };
  }

  /** Tocar una casilla explica lo que hay en ella. */
  toca(x: number, y: number): void {
    if (this.cuadro === 'palabra') { this.cierraPalabra(); return; }
    if (!this.lista) return;
    const z = this.zonaTablero;
    const { ancho, alto } = this.nivel!;
    const cx = Math.floor((x - z.x) / z.celda);
    const cy = Math.floor((y - z.y) / z.celda);
    if (cx < 0 || cy < 0 || cx >= ancho || cy >= alto) return;
    const texto = describe(this.partida.en(cy * ancho + cx), this.partida.motor.reglas());
    if (!texto || this.partida.perdida || this.deshacerHasta >= 0) return;
    this.pista = null;
    this.mensaje = { texto, hasta: performance.now() + 5000 };
    this.app.sonido.boton();
  }

  // ------------------------------------------------------------------ ganar

  private gana(c: Cambio): void {
    const j = jugador();
    this.ganadoEn = performance.now();
    this.animo = ANIMOS[(this.numero * 7 + j.nombre.length + this.partida.pasos) % ANIMOS.length]!;
    this.cola = [];
    this.pista = null;
    this.mensaje = null;
    this.app.sonido.gana();
    if (c.nuevas.length) this.brillo = { reglas: c.nuevas, hasta: this.ganadoEn + 900 };
    apuntaVictoria(j, this.modo, this.numero, this.partida.pistas > 0);
    if (this.modo === ESCUELA) {
      // Lo que se aprende en la escuela no hace falta volver a explicarlo.
      for (const t of this.nivel!.tipo) if (t >= TXT_PROP && t < TXT_PROP + 8 && !j.vistas.includes(t - TXT_PROP)) j.vistas.push(t - TXT_PROP);
    }
    const clave = `${datos.actual}/${this.modo}`;
    const limpia = !this.partida.pistas && this.ideasDichas < 2;
    rachas.set(clave, limpia ? (rachas.get(clave) ?? 0) + 1 : 0);
    this.propone = this.modo !== ESCUELA && this.modo < DIFICULTADES.length - 1 && rachas.get(clave)! >= 5;
    datos.partida = null;
    guarda();
    const { ancho, alto } = this.nivel!;
    for (let i = 0; i < 70; i++) {
      this.motas.push({
        x: Math.random() * ancho * LADO, y: -Math.random() * alto * 6, vx: (Math.random() - 0.5) * 30, vy: 20 + Math.random() * 30,
        color: 9 + Math.floor(Math.random() * 6), hasta: this.ganadoEn + 2200 + Math.random() * 900, grande: 2 + Math.floor(Math.random() * 2),
      });
    }
  }

  private haySiguiente(): boolean {
    return this.app.fabrica.existe(this.modo, this.numero + 1);
  }

  private siguiente(): void {
    this.app.sonido.boton();
    if (this.haySiguiente()) this.app.ve(new Juego(this.app, this.modo, this.numero + 1));
    else this.app.ve(new Menu(this.app));
  }

  /** Pasa a otra dificultad, por donde la dejó este jugador. */
  private cambiaA(modo: number): void {
    rachas.clear();
    this.app.sonido.reglaNueva();
    this.app.ve(new Juego(this.app, modo, siguienteDe(jugador(), modo)));
  }

  private cierraPalabra(): void {
    this.app.sonido.boton();
    this.cuadro = 'nada';
    this.entrada = performance.now();
  }

  private pausa(): void {
    this.app.sonido.boton();
    if (this.cuadro === 'nada' && !this.partida?.ganada) this.cuadro = 'pausa';
    else if (this.cuadro === 'pausa') this.cuadro = 'nada';
  }

  atras(): boolean {
    if (this.cuadro === 'palabra') this.cierraPalabra();
    else if (this.cuadro === 'ganado' || !this.nivel) this.app.ve(new Menu(this.app));
    else this.pausa();
    return true;
  }

  tecla(k: string): boolean {
    if (this.cuadro === 'palabra' && (k === 'Enter' || k === ' ')) { this.cierraPalabra(); return true; }
    if (this.partida?.ganada) {
      if (k === 'Enter' || k === ' ') { if (this.cuadro === 'ganado') this.siguiente(); return true; }
      if (k === 'r' || k === 'R') { this.reinicia(); return true; }
      return false;
    }
    if (k === 'z' || k === 'Z' || k === 'Backspace') this.deshaz();
    else if (k === 'r' || k === 'R') this.reinicia();
    else if (k === 'p' || k === 'P' || k === 'h' || k === 'H') void this.pidePista();
    else return false;
    return true;
  }

  // ------------------------------------------------------------------ dibujar

  movida(t: number): boolean {
    return !this.nivel || t < this.entrada + 700 || this.anim !== null || this.motas.length > 0 || this.golpe !== null
      || (this.brillo !== null && t < this.brillo.hasta) || (this.partida.ganada && t < this.ganadoEn + TARDA_CARTEL + 400);
  }

  dibuja(t: number): void {
    const { pantalla: p, ui } = this.app;
    const { l } = p;

    if (this.anim && t >= this.anim.empieza + this.anim.dura) {
      const { alAcabar } = this.anim;
      this.anim = null;
      alAcabar();
    }
    if (this.mensaje && t > this.mensaje.hasta) this.mensaje = null;
    if (this.partida?.ganada && this.cuadro === 'nada' && t > this.ganadoEn + TARDA_CARTEL) this.cuadro = 'ganado';

    const r = this.reparto();
    this.pintaTele(l, r.tele, t);
    this.pintaMandos(l, r, t);
    this.pintaCabecera(l, r, t);
    if (this.cuadro !== 'nada') {
      ui.soloLoNuevo();
      if (this.cuadro === 'ganado') this.pintaGanado(p.encima, r.tele, t);
      else if (this.cuadro === 'pausa') this.pintaPausa(p.encima, r.tele);
      else this.pintaPalabra(p.encima, t);
    }
  }

  /** Reparte la pantalla entre la tele, los mandos y los textos, según esté de pie o tumbada. */
  private reparto(): { tele: Hueco; cabecera: Hueco; mensaje: Hueco; flechas: Hueco | null; acciones: Hueco; panel: Hueco[] } {
    const { ancho: w, alto: h, margen: m, tumbada } = this.app.pantalla;
    if (tumbada) {
      const izq = m.izquierda + (datos.teclas ? 122 : 104);
      const der = m.derecha + 76;
      const alto = 80;
      return {
        tele: { x: izq, y: 0, w: w - izq - der, h },
        cabecera: { x: m.izquierda + 5, y: m.arriba + 5, w: izq - m.izquierda - 10, h: 38 },
        mensaje: { x: m.izquierda + 5, y: m.arriba + 46, w: izq - m.izquierda - 10, h: h - m.arriba - m.abajo - 46 - (datos.teclas ? alto + 12 : 6) },
        flechas: datos.teclas ? { x: m.izquierda + 5, y: h - m.abajo - alto - 6, w: izq - m.izquierda - 10, h: alto } : null,
        acciones: { x: w - der + 6, y: h - m.abajo - 176, w: 64, h: 170 },
        panel: [{ x: 0, y: 0, w: izq, h }, { x: w - der, y: 0, w: der, h }],
      };
    }
    const cab = m.arriba + 26;
    const alto = datos.teclas ? Math.max(104, Math.min(136, Math.round(h * 0.27))) : 58;
    const y = h - m.abajo - alto;
    const cruz = Math.min(150, Math.round(w * 0.6));
    return {
      tele: { x: 0, y: cab, w, h: y - cab },
      cabecera: { x: 5, y: m.arriba + 3, w: w - 10, h: 20 },
      mensaje: { x: 4, y: y - 37, w: w - 8, h: 33 },
      flechas: datos.teclas ? { x: 6, y: y + 15, w: cruz, h: alto - 21 } : null,
      acciones: datos.teclas
        ? { x: cruz + 14, y: y + 15, w: w - cruz - 20, h: alto - 21 }
        : { x: 6, y: y + 14, w: w - 12, h: alto - 20 },
      panel: [{ x: 0, y, w, h: h - y }],
    };
  }

  private pintaTele(l: Lienzo, tele: Hueco, t: number): void {
    const { pantalla: p } = this.app;
    const cargando = !this.nivel || t < this.entrada;
    const color = this.nivel ? this.tema.borde : NEGRO;
    const ganando = this.partida?.ganada;
    if (cargando) rayas(l, tele.x, tele.y, tele.w, tele.h, t, true);
    else if (ganando) {
      // Al ganar, el borde se llena de los colores del arcoíris.
      for (let y = 0; y < tele.h; y++) {
        const k = Math.floor((y + (t - this.ganadoEn) / 14) / 9);
        l.caja(tele.x, tele.y + y, tele.w, 1, ARCOIRIS[k % 4]!);
      }
    } else l.caja(tele.x, tele.y, tele.w, tele.h, color);

    const abajo = p.tumbada ? 0 : 38;
    if (!this.nivel) {
      const cx = tele.x + tele.w / 2;
      const cy = tele.y + tele.h / 2;
      const tarda = t > this.llegada + 1500;
      const frase = renglones(tarda ? 'BOBO ESTÁ INVENTANDO UN NIVEL...' : 'CARGANDO...', Math.floor((tele.w - 40) / 8));
      l.caja(tele.x + 14, Math.round(cy - 14), tele.w - 28, 18 + frase.length * 11, NEGRO);
      frase.forEach((f, i) => l.centrado(f, cx, Math.round(cy - 5 + i * 11), BLANCO + BRILLO));
      return;
    }
    const { ancho, alto } = this.nivel;
    // Debajo se deja sitio para los mensajes, salvo que eso obligue a hacer el tablero más pequeño:
    // entonces los mensajes, que son pasajeros, van por encima.
    const sin: Hueco = { x: tele.x + 1, y: tele.y + 1, w: tele.w - 2, h: tele.h - 2 };
    const con: Hueco = { ...sin, h: sin.h - abajo };
    const [bw, bh] = [ancho * LADO, alto * LADO];
    this.mensajeEncima = this.modo !== ESCUELA && p.zoomPara(bw, bh, sin) > p.zoomPara(bw, bh, con);
    const { l: b, en } = p.ponTablero(bw, bh, this.mensajeEncima ? sin : con);
    this.zonaTablero = { ...en, celda: en.w / ancho };
    const [mx, my] = [Math.floor(en.x) - 2, Math.floor(en.y) - 2];
    l.caja(mx, my, Math.ceil(en.w) + 5, Math.ceil(en.h) + 5, NEGRO);
    if (color === NEGRO && !cargando && !ganando) l.marco(mx - 1, my - 1, Math.ceil(en.w) + 7, Math.ceil(en.h) + 7, BLANCO);
    this.pintaPartida(b, t);
  }

  private pintaPartida(b: Lienzo, t: number): void {
    b.borra();
    if (t < this.entrada || this.cuadro === 'palabra') return;
    const { ancho } = this.nivel!;
    const bobo = jugador().color;
    const { anim } = this;
    const vista = anim ? anim.vista : vistaDe(this.partida.motor);
    const avance = anim ? Math.min(1, (t - anim.empieza) / anim.dura) : 1;

    // Las piezas van apareciendo en diagonal.
    const llega = (c: number) => this.entrada + ((c % ancho) + Math.floor(c / ancho)) * 24;
    if (this.golpe && t > this.golpe.t + 90) this.golpe = null;
    const { golpe } = this;
    const empujon = golpe ? Math.round(3 * Math.sin((Math.PI * (t - golpe.t)) / 90)) : 0;
    const tus = new Set(vista.reglas.filter((r) => r.objeto === palabraProp(PROP.TU)).map((r) => r.sujeto));
    const salto = this.partida.ganada && !anim ? Math.round(Math.abs(Math.sin((t - this.ganadoEn) / 130)) * 5) : 0;

    pintaTablero(b, vista, this.tema, 0, 0, {
      bobo, miraIzquierda: this.miraIzquierda,
      foto: Math.floor(t / 260),
      fotoTu: anim ? (avance < 0.6 ? 1 : 0) : t % 3300 < 130 ? 2 : 0,
      oculta: t < this.entrada + 700 ? (i) => t < llega(vista.pos[i]!) : undefined,
      mueve: (i) => {
        if (anim) {
          const a = anim.desde[i]!;
          const d = vista.pos[i]!;
          if (a === d || a === MUERTO) return [0, 0];
          const f = 1 - avance;
          return [Math.round(((a % ancho) - (d % ancho)) * LADO * f), Math.round((Math.floor(a / ancho) - Math.floor(d / ancho)) * LADO * f)];
        }
        if (tus.has(vista.tipo[i]!)) {
          if (golpe) return [[empujon, 0], [0, empujon], [-empujon, 0], [0, -empujon]][golpe.dir] as [number, number];
          if (salto) return [0, -salto];
        }
        return [0, 0];
      },
    });

    if (this.brillo && t < this.brillo.hasta) {
      const c = 9 + (Math.floor(t / 60) % 6);
      for (const r of this.brillo.reglas) enciende(b, r, ancho, c);
    }
    if (this.pista) this.pintaPista(b, t);

    const dt = Math.min(0.05, (t - (this.tMotas || t)) / 1000);
    this.tMotas = t;
    this.motas = this.motas.filter((m) => t < m.hasta);
    for (const m of this.motas) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.vy += 130 * dt * (m.hasta - this.ganadoEn > 1500 && this.partida.ganada ? 0.25 : 1);
      b.caja(Math.round(m.x), Math.round(m.y), m.grande, m.grande, m.color);
    }
  }

  private tMotas = 0;

  private pintaPista(b: Lienzo, t: number): void {
    const { ancho } = this.nivel!;
    const { celdas, objeto, dir } = this.pista!;
    const xy = (c: number) => [(c % ancho) * LADO, Math.floor(c / ancho) * LADO] as const;
    const k = Math.floor(t / 90);
    celdas.forEach((c, i) => {
      const [x, y] = xy(c);
      const g = (k - i) % 6 === 0 ? 3 : 2;
      b.caja(x + 8 - Math.floor(g / 2), y + 8 - Math.floor(g / 2), g, g, AMARILLO + BRILLO);
    });
    const [x, y] = xy(objeto);
    if (Math.floor(t / 200) % 3) b.marco(x, y, LADO, LADO, AMARILLO + BRILLO, 2);
    // Una flecha que asoma por delante de lo que hay que empujar.
    const s = Math.floor(t / 110) % 4;
    const [dx, dy] = [[1, 0], [0, 1], [-1, 0], [0, -1]][dir]!;
    const [fx, fy] = [x + dx! * (13 + s), y + dy! * (13 + s)];
    const flecha = icono('arriba');
    b.dibuja(flecha, fx, fy, { giro: (dir + 1) % 4, tinta: NEGRO });
    b.dibuja(flecha, fx - dx!, fy - dy!, { giro: (dir + 1) % 4, tinta: AMARILLO + BRILLO });
  }

  private pintaMandos(l: Lienzo, r: ReturnType<Juego['reparto']>, t: number): void {
    const { ui } = this.app;
    const { tumbada } = this.app.pantalla;
    for (const c of r.panel) ui.carcasa(l, c.x, c.y, c.w, c.h);
    const a = r.acciones;

    if (tumbada) ui.arcoiris(l, this.app.pantalla.ancho - this.app.pantalla.margen.derecha - 48, 0, Math.max(0, a.y - 6), 6);
    else {
      // La banda con el nombre del aparato y la franja de colores.
      const c = r.panel[0]!;
      l.fina('BOBO ERES TÚ', 8, c.y + 4, BLANCO + BRILLO);
      ui.arcoiris(l, c.w - 46, c.y + 1, 12, 9);
    }

    const g = 4;
    if (r.flechas) {
      const f = r.flechas;
      const kw = Math.floor((f.w - 2 * g) / 3);
      const kh = Math.floor((f.h - g) / 2);
      const flecha = (id: string, dir: Dir, col: number, fila: number, numero: string) => {
        const x = f.x + col * (kw + g);
        const y = f.y + fila * (kh + g);
        ui.tecla(l, { id, grupo: 'flechas', x, y, w: kw, h: kh, icono: 'arriba', giro: (dir + 1) % 4, repite: true, al: () => this.desliza(dir) });
        // En el Spectrum los cursores estaban en el 5, el 6, el 7 y el 8.
        l.texto(numero, x + 4, y + (ui.pulsados.has(id) ? 6 : 4), 20);
      };
      flecha('arriba', 3, 1, 0, '7');
      flecha('izquierda', 2, 0, 1, '5');
      flecha('abajo', 1, 1, 1, '6');
      flecha('derecha', 0, 2, 1, '8');
    }

    const parado = t - this.ultimoToque > PENSANDO_MUCHO;
    const avisaDeshacer = (this.partida?.perdida || this.deshacerHasta >= 0) && flash(t);
    const avisaPista = !avisaDeshacer && this.lista && !this.pista && !this.partida.perdida && !this.partida.ganada
      && (parado || this.partida.reinicios >= 5 || this.partida.deshechos >= 120) && !this.partida.pistas && !this.ideasDichas && flash(t);
    const deshacer = { id: 'deshacer', icono: 'deshacer' as const, rotulo: 'DESHACER', repite: true, aviso: avisaDeshacer, al: () => this.deshaz() };
    const pista = { id: 'pista', icono: 'pista' as const, rotulo: 'PISTA', aviso: avisaPista, al: () => void this.pidePista() };
    const otra = { id: 'reiniciar', icono: 'reiniciar' as const, rotulo: 'REPETIR', al: () => this.reinicia() };
    if (tumbada) {
      const h2 = Math.floor((a.h - 2 * g) / 3);
      ui.tecla(l, { ...pista, x: a.x, y: a.y, w: a.w, h: h2 });
      ui.tecla(l, { ...otra, x: a.x, y: a.y + h2 + g, w: a.w, h: h2 });
      ui.tecla(l, { ...deshacer, x: a.x, y: a.y + 2 * (h2 + g), w: a.w, h: h2 });
    } else if (r.flechas) {
      const h2 = Math.floor((a.h - 2 * g) * 0.29);
      ui.tecla(l, { ...pista, x: a.x, y: a.y, w: a.w, h: h2 });
      ui.tecla(l, { ...otra, x: a.x, y: a.y + h2 + g, w: a.w, h: h2 });
      ui.tecla(l, { ...deshacer, x: a.x, y: a.y + 2 * (h2 + g), w: a.w, h: a.h - 2 * (h2 + g) });
    } else {
      const w3 = Math.floor((a.w - 2 * g) / 3);
      ui.tecla(l, { ...otra, x: a.x, y: a.y, w: w3, h: a.h });
      ui.tecla(l, { ...pista, x: a.x + w3 + g, y: a.y, w: w3, h: a.h });
      ui.tecla(l, { ...deshacer, x: a.x + 2 * (w3 + g), y: a.y, w: w3, h: a.h });
    }
  }

  private pintaCabecera(l: Lienzo, r: ReturnType<Juego['reparto']>, t: number): void {
    const { ui, pantalla: p } = this.app;
    const c = r.cabecera;
    if (!p.tumbada) {
      ui.carcasa(l, 0, 0, p.ancho, c.y + c.h + 3);
    }
    ui.tecla(l, { id: 'menu', x: c.x, y: c.y, w: 28, h: 20, icono: 'menu', al: () => this.pausa() });
    const color = colorModo(this.modo);
    const titulo = `${nombreModo(this.modo)} ${this.numero}`;
    const nombre = this.nivel?.titulo ?? '';
    if (p.tumbada) {
      l.texto(String(this.numero), c.x + 34, c.y + 6, color);
      l.fina(nombreModo(this.modo), c.x + 36 + String(this.numero).length * 8, c.y + 6, color);
      renglonesFinos(nombre, c.w).slice(0, 2).forEach((f, i) => l.fina(f, c.x, c.y + 24 + i * 9, BLANCO + BRILLO));
    } else {
      l.texto(titulo, c.x + 34, c.y + 1, color);
      l.fina(nombre, c.x + 34, c.y + 12, BLANCO + BRILLO);
      const pasos = String(this.partida?.pasos ?? 0);
      l.texto(pasos, c.x + c.w - pasos.length * 8, c.y + 1, BLANCO);
      l.fina('PASOS', c.x + c.w - anchoFina('PASOS'), c.y + 12, BLANCO);
    }

    // Lo que dice Bobo
    const texto = this.mensaje?.texto ?? (t > this.entrada ? this.ayuda : '');
    if (!texto || this.partida?.ganada) return;
    const m = { ...r.mensaje };
    if (this.mensajeEncima) {
      l = p.encima;
      // Que no tape lo que señala la pista.
      const abajo = this.pista && Math.floor(this.pista.objeto / this.nivel!.ancho) > this.nivel!.alto / 2;
      if (abajo) m.y = r.tele.y + 2;
    }
    const letras = Math.floor((m.w - 6) / 8);
    const caben = Math.floor((m.h - 2) / 10);
    let filas = renglones(texto, letras);
    if (filas.length <= caben) {
      const h = filas.length * 10 + 4;
      const y = p.tumbada ? m.y : m.y + Math.round((m.h - h) / 2);
      l.caja(m.x, y, m.w, h, NEGRO);
      filas.forEach((f, i) => (p.tumbada ? l.texto(f, m.x + 3, y + 3 + i * 10, BLANCO + BRILLO) : l.centrado(f, m.x + m.w / 2, y + 3 + i * 10, BLANCO + BRILLO)));
    } else {
      // Si no cabe con la letra gruesa, con la fina.
      filas = renglonesFinos(texto, m.w - 6);
      const h = filas.length * 9 + 4;
      l.caja(m.x, m.y, m.w, h, NEGRO);
      filas.forEach((f, i) => l.fina(f, m.x + 3, m.y + 3 + i * 9, BLANCO + BRILLO));
    }
  }

  // ------------------------------------------------------------------ cuadros

  private caja(o: Lienzo, tele: Hueco, w: number, h: number, color: number): Hueco {
    const { ancho, alto } = this.app.pantalla;
    const x = Math.round(Math.max(2, Math.min(ancho - w - 2, tele.x + tele.w / 2 - w / 2)));
    const y = Math.round(Math.max(2, Math.min(alto - h - 2, tele.y + tele.h / 2 - h / 2)));
    o.caja(x - 2, y - 2, w + 4, h + 4, NEGRO);
    o.marco(x, y, w, h, color, 2);
    return { x, y, w, h };
  }

  private pintaGanado(o: Lienzo, tele: Hueco, t: number): void {
    const { ui } = this.app;
    const sinAyuda = !this.partida.pistas;
    const sobra = this.partida.pasos - this.nivel!.pasos;
    const conMejor = this.nivel!.pasos > 0;
    const frase = conMejor && sobra < 0 ? '¡LE HAS GANADO AL ORDENADOR!' : conMejor && sobra === 0 ? '¡NI UN PASO DE MÁS!' : '';
    const ultima = this.modo === ESCUELA && this.numero === NUM_LECCIONES;
    const h = 118 + (frase ? 12 : 0) + (this.propone ? 30 : ultima ? 14 : 0);
    const c = this.caja(o, tele, 184, h, AMARILLO + BRILLO);
    const cx = c.x + c.w / 2;
    let y = c.y + 12;
    // Cada letra de un color, cambiando sin parar.
    const letras = [...this.animo];
    const zoom = letras.length <= 10 ? 2 : 1;
    letras.forEach((q, i) => o.texto(q, Math.round(cx - (letras.length * 8 * zoom) / 2) + i * 8 * zoom, y, 9 + ((i + Math.floor(t / 110)) % 6), zoom));
    y += 8 * zoom + 8;
    o.dibuja(icono('estrella'), Math.round(cx - 8), y, sinAyuda ? {} : { tinta: BLANCO });
    y += 21;
    o.centrado(`${this.partida.pasos} ${this.partida.pasos === 1 ? 'PASO' : 'PASOS'}`, cx, y, BLANCO + BRILLO);
    y += 13;
    if (frase) {
      o.fina(frase, Math.round(cx - anchoFina(frase) / 2), y, VERDE + BRILLO);
      y += 12;
    }
    if (this.propone) {
      ui.cartel(o, {
        id: 'subir', x: c.x + 8, y: y - 2, w: c.w - 16, h: 26, color: CIAN + BRILLO, lleno: flash(t),
        texto: `¿PROBAMOS ${DIFICULTADES[this.modo + 1]!.nombre}?`, al: () => this.cambiaA(this.modo + 1),
      });
      y += 30;
    } else if (ultima) {
      o.centrado('¡YA SABES JUGAR!', cx, y, CIAN + BRILLO);
      y += 14;
    }
    const by = c.y + c.h - 42;
    const f = ui.cartel(o, { id: 'siguiente', x: c.x + 60, y: by, w: c.w - 68, h: 34, color: VERDE + BRILLO, lleno: true, al: () => this.siguiente() });
    const rotulo = this.haySiguiente() ? 'SIGUIENTE' : 'AL MENÚ';
    o.texto(rotulo, c.x + 68, by + 13, f ? NEGRO : VERDE + BRILLO);
    o.dibuja(icono('arriba'), c.x + c.w - 30, by + 9, { giro: 1, tinta: f ? NEGRO : VERDE + BRILLO });
    const f2 = ui.cartel(o, { id: 'otravez', x: c.x + 8, y: by, w: 46, h: 34, color: BLANCO + BRILLO, al: () => this.reinicia() });
    o.dibuja(icono('reiniciar'), c.x + 23, by + 9, f2 ? { tinta: NEGRO } : {});
    // Quien quiera irse, tiene la tecla de menú arriba.
    const m = this.reparto().cabecera;
    ui.registra({ id: 'menu', x: m.x, y: m.y, w: 34, h: 24, al: () => { this.app.sonido.boton(); this.app.ve(new Menu(this.app)); } });
  }

  private pintaPausa(o: Lienzo, tele: Hueco): void {
    const { ui, sonido } = this.app;
    const filas: { id: string; texto: string; color: number; al: () => void }[] = [
      { id: 'seguir', texto: 'SEGUIR JUGANDO', color: VERDE + BRILLO, al: () => this.pausa() },
      { id: 'diccionario', texto: 'LAS PALABRAS', color: CIAN + BRILLO, al: () => { sonido.boton(); this.app.ve(new Palabras(this.app, () => new Juego(this.app, this.modo, this.numero))); } },
      { id: 'sonar', texto: datos.sonido ? 'QUITAR SONIDO' : 'PONER SONIDO', color: AMARILLO + BRILLO, al: () => { datos.sonido = !datos.sonido; sonido.activo = datos.sonido; guarda(); sonido.boton(); } },
      { id: 'saltar', texto: 'SALTAR NIVEL', color: MAGENTA + BRILLO, al: () => this.siguiente() },
      ...(this.modo > 0 ? [{ id: 'facil', texto: 'UNO MÁS FÁCIL', color: BLANCO + BRILLO, al: () => this.cambiaA(this.modo - 1) }] : []),
      { id: 'salir', texto: 'IR AL MENÚ', color: ROJO + BRILLO, al: () => { sonido.boton(); this.app.ve(new Menu(this.app)); } },
    ];
    const alto = Math.min(30, Math.floor((this.app.pantalla.alto - 34) / filas.length) - 5);
    const gestos = ['DESLIZA Y NO SUELTES: ANDAR', 'TOCA CON DOS DEDOS: DESHACER'];
    const conGestos = this.app.pantalla.alto > 24 + filas.length * (alto + 5) + 40;
    const c = this.caja(o, tele, 168, 24 + filas.length * (alto + 5) + 3 + (conGestos ? 24 : 0), BLANCO + BRILLO);
    o.centrado('PAUSA', c.x + c.w / 2, c.y + 9, BLANCO + BRILLO);
    if (conGestos) gestos.forEach((g, i) => o.fina(g, Math.round(c.x + (c.w - anchoFina(g)) / 2), c.y + c.h - 23 + i * 9, BLANCO));
    filas.forEach((f, i) => ui.cartel(o, { id: f.id, texto: f.texto, color: f.color, al: f.al, x: c.x + 8, y: c.y + 23 + i * (alto + 5), w: c.w - 16, h: alto }));
    // Tocar fuera también cierra.
    const m = this.reparto().cabecera;
    ui.registra({ id: 'menu', x: m.x, y: m.y, w: 34, h: 24, al: () => this.pausa() });
  }

  private pintaPalabra(o: Lienzo, t: number): void {
    const { ui, pantalla: p } = this.app;
    const w = Math.min(212, p.ancho - 8);
    const h = Math.min(p.alto - 8, 236);
    const c = this.caja(o, { x: 0, y: 0, w: p.ancho, h: p.alto }, w, h, CIAN + BRILLO);
    o.centrado('¡PALABRA NUEVA!', c.x + w / 2, c.y + 9, flash(t) ? AMARILLO + BRILLO : BLANCO + BRILLO);
    pintaPagina(o, paginaDe(this.palabraNueva), this.demo!, t, c.x + 2, c.y + 20, w - 4, h - 58);
    ui.cartel(o, { id: 'vale', x: c.x + Math.round(w / 2) - 50, y: c.y + h - 36, w: 100, h: 28, color: VERDE + BRILLO, lleno: true, texto: '¡VALE!', al: () => this.cierraPalabra() });
  }
}

/** Parte un texto en renglones que quepan en ese ancho con la letra fina. */
function renglonesFinos(s: string, ancho: number): string[] {
  const lista: string[] = [];
  let actual = '';
  for (const palabra of s.split(' ')) {
    const junto = actual ? `${actual} ${palabra}` : palabra;
    if (actual && anchoFina(junto) > ancho) {
      lista.push(actual);
      actual = palabra;
    } else actual = junto;
  }
  if (actual) lista.push(actual);
  return lista;
}

