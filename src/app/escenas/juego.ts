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
import { COSA } from '../../juego/palabras.ts';
import { temaDe, type Tema } from '../../juego/temas.ts';
import {
  AMARILLO, AZUL, BLANCO, BRILLO, CIAN, GOMA_LUZ, MAGENTA, NADA, NEGRO, ROJO, VERDE,
} from '../../pantalla/colores.ts';
import { anicos, apaga, apertura, chispas, choque, cruz, destello, hundimiento, onda, polvo, rotura, zetas, type Efecto } from '../../pantalla/efectos.ts';
import { LADO, colorDe, gestoDe, imagenDe } from '../../pantalla/fichas.ts';
import { anchoFina, anchoTexto, renglones, type Lienzo } from '../../pantalla/lienzo.ts';
import { enciende, pintaTablero, vistaDe, type Vista } from '../../pantalla/tablero.ts';
import { FESTEJO } from '../../pantalla/retratos.ts';
import { entre, frena, trama } from '../../pantalla/trama.ts';
import { ESCUELA } from '../fabrica.ts';
import { apuntaVictoria, datos, guarda, jugador, rastroDe, siguiente as siguienteDe } from '../guardado.ts';
import { ARCOIRIS, icono } from '../interfaz.ts';
import type { Hueco } from '../pantalla.ts';
import { CALMA, flash, type App, type Escena } from './base.ts';
import { Demo } from './demo.ts';
import { Menu, colorModo, nombreModo } from './menu.ts';
import { Palabras, paginaDe, pintaPagina } from './palabras.ts';
import { franjas, rayas } from './portada.ts';

const DURA_PASO = 105;
const DURA_PRISA = 60;
const DURA_CARGA = 420;
const TARDA_CARTEL = 1150;
/** Una frase nueva se lee palabra por palabra, al compás de su sonido. */
const DURA_PALABRA = 65;
const DURA_MAGIA = 380;
const DURA_APARECE = 150;
const DURA_CUADRO = 170;
/** Los píxeles que se levanta del suelo cada uno al andar. Lo que no está aquí da saltitos como Bobo. */
const SALTO: Record<number, number> = { [COSA.RANA]: 7, [COSA.PATO]: 2, [COSA.ROBOT]: 0, [COSA.ARANA]: 1, [COSA.FUEGO]: 1 };
const SALTO_NORMAL = 3;
/** Cuánto tarda en aburrirse y en dormirse. */
const SE_ABURRE = 4000;
const SE_DUERME = 50000;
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
  /** Hacia dónde se ha dado el paso, o -1 si se está deshaciendo. */
  dir: Dir | -1;
  empuja: boolean;
}

interface Mota { x: number; y: number; vx: number; vy: number; color: number; hasta: number; grande: number }

type Cuadro = 'nada' | 'pausa' | 'palabra' | 'ganado';

/** Victorias seguidas casi sin ayuda en cada modo, para proponer algo más difícil. Solo dura lo que la sesión. */
const rachas = new Map<string, number>();

export class Juego implements Escena {
  readonly hondura = 4;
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
  private efectos: Efecto[] = [];
  /** Frases recién formadas, que se están leyendo. */
  private lecturas: { regla: Regla; desde: number; hecha: boolean }[] = [];
  /** Cosas que se están convirtiendo en otras: qué eran y desde cuándo. */
  private magia = new Map<number, { de: number; desde: number }>();
  private aterriza = -1e9;
  private temblor = { hasta: 0, fuerza: 0 };
  private borde: { colores: readonly number[]; alto: number; hasta: number } | null = null;
  /** Cuánta luz se ha ido: sube hasta 1 cuando ya no queda nadie a quien mover. */
  private sombra = 0;
  private tSombra = 0;
  private cuadroVisto: Cuadro = 'nada';
  private cuadroDesde = -1e9;
  private cuadroEn: Hueco = { x: 0, y: 0, w: 0, h: 0 };
  private dicho = { texto: '', desde: 0 };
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
  /** Ya ha sonado la estrella al caerle a Bobo en la cabeza. */
  private tilin = false;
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

  /** Ya ha llegado a la meta, y aún no ha salido el cartel. */
  private get celebrando(): boolean {
    return this.ganadoEn > 0 && this.partida.ganada && this.cuadro === 'nada';
  }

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
    const desde = this.sitiosTu();
    const c = this.partida.mueve(dir);
    this.pista = null;
    if (!c) {
      this.golpe = { dir, t: ahora };
      for (const [x, y] of this.sitiosTu()) this.efectos.push(choque(x, y, dir, ahora + 40));
      this.app.sonido.tope();
      this.siguientePaso();
      return;
    }
    if (this.mensaje && this.mensaje.hasta !== Infinity) this.mensaje = null;
    const empuja = (c.sucesos & S_EMPUJON) !== 0;
    if (empuja) this.app.sonido.empuja();
    else {
      this.app.sonido.paso();
      for (const [x, y] of desde.slice(0, 6)) this.efectos.push(polvo(x, y, dir, ahora));
    }
    this.recuerda();
    this.anima(c.antes, c.despues, c.tumba, () => this.trasPaso(c), dir, empuja);
  }

  /** Mueve los dibujos de un tablero al otro. */
  private anima(antes: Uint8Array, despues: Uint8Array, tumba: Uint8Array | null, alAcabar: () => void, dir: Dir | -1 = -1, empuja = false): void {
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
      desde: antes.slice(n), empieza: performance.now(), dura: this.cola.length ? DURA_PRISA : DURA_PASO, alAcabar, dir, empuja,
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

  /** Dónde está cada TÚ, en píxeles del tablero. */
  private sitiosTu(): (readonly [number, number])[] {
    const { motor } = this.partida;
    const sitios = new Set<number>();
    for (let i = 0; i < motor.n; i++) if (motor.pos[i] !== MUERTO && motor.props[motor.tipo[i]!]! & 1) sitios.add(motor.pos[i]!);
    return [...sitios].map((q) => this.xy(q));
  }

  private xy(celda: number): readonly [number, number] {
    const { ancho } = this.nivel!;
    return [(celda % ancho) * LADO, Math.floor(celda / ancho) * LADO];
  }

  private tiembla(fuerza: number, dura: number): void {
    if (!CALMA) this.temblor = { hasta: performance.now() + dura, fuerza };
  }

  /** El borde de la tele se llena de franjas un instante. */
  private destellaBorde(colores: readonly number[], dura: number, alto = 4): void {
    if (!CALMA) this.borde = { colores, alto, hasta: performance.now() + dura };
  }

  /** Lo que se ve al desaparecer o transformarse algo. */
  private efectosDe(c: Cambio): void {
    const n = c.antes.length / 2;
    const ahora = performance.now();
    const bobo = jugador().color;
    const { props } = this.partida.motor;
    const tiene = (tipo: number, prop: number) => tipo < 32 && (props[tipo]! & (1 << prop)) !== 0;
    const caidos = new Map<number, number[]>();
    for (let i = 0; i < n; i++) {
      if (c.antes[n + i] !== MUERTO && c.despues[n + i] === MUERTO) {
        const q = c.tumba[i]!;
        if (!caidos.has(q)) caidos.set(q, []);
        caidos.get(q)!.push(i);
      } else if (c.antes[i] !== c.despues[i]) {
        // Si la frase que lo cambia se acaba de escribir, primero se lee y luego ocurre.
        const porFrase = c.nuevas.some((r) => r.sujeto === c.antes[i] && r.celdas.length);
        const desde = ahora + (porFrase ? 3 * DURA_PALABRA : 0);
        this.magia.set(i, { de: c.antes[i]!, desde });
        const [x, y] = this.xy(c.despues[n + i]!);
        this.efectos.push(chispas(x, y, colorDe(c.despues[i]!, bobo) + BRILLO, desde + DURA_MAGIA * 0.6));
      }
    }
    for (const [q, quienes] of caidos) {
      const [x, y] = this.xy(q);
      const tipos = quienes.map((i) => c.antes[i]!);
      const por = quienes.reduce((a, i) => a | c.causa[i]!, 0);
      if (por & S_HUNDIDO) {
        const k = Math.max(0, tipos.findIndex((v) => tiene(v, PROP.HUNDE)));
        const caen = tipos.filter((_, j) => j !== k).map((v) => imagenDe(v, bobo));
        const color = tipos[k] === COSA.LAVA ? AMARILLO : tipos[k] === COSA.AGUA ? CIAN : colorDe(tipos[k]!, bobo);
        this.efectos.push(hundimiento(x, y, caen, imagenDe(tipos[k]!, bobo), color + BRILLO, bobo, ahora));
      } else if (por & S_ABIERTO) {
        const k = Math.max(0, tipos.findIndex((v) => tiene(v, PROP.CIERRA)));
        const llave = tipos.find((_, j) => j !== k);
        this.efectos.push(apertura(x, y, imagenDe(tipos[k]!, bobo), llave === undefined ? null : imagenDe(llave, bobo), bobo, ahora));
      } else {
        for (const v of tipos) this.efectos.push(anicos(x, y, imagenDe(v, bobo), bobo, ahora));
      }
    }
  }

  /** Lo que se ve y se oye cuando las piezas llegan a su sitio. */
  private trasPaso(c: Cambio): void {
    const { sonido } = this.app;
    const ahora = performance.now();
    const bobo = jugador().color;
    this.efectosDe(c);
    if (!(c.sucesos & S_EMPUJON)) this.aterriza = ahora;
    c.nuevas.slice(0, 4).forEach((regla, k) => this.lecturas.push({ regla, desde: ahora + k * 110, hecha: false }));
    if (this.partida.ganada) { this.gana(); return; }

    for (const r of c.rotas.slice(0, 4)) {
      for (const q of r.celdas) if (this.partida.en(q).some(esPalabra)) this.efectos.push(rotura(...this.xy(q), ahora));
    }
    const fondo = this.tema.borde;
    if (c.sucesos & S_TRANSFORMA) this.destellaBorde(ARCOIRIS, 300, 6);
    else if (c.sucesos & S_MUERTE) this.destellaBorde([ROJO + BRILLO, fondo], 220, 5);
    else if (c.sucesos & S_HUNDIDO) this.destellaBorde([AZUL + BRILLO, CIAN + BRILLO, fondo], 220, 5);
    else if (c.nuevas.length) this.destellaBorde([colorDe(c.nuevas[0]!.objeto, bobo) + BRILLO, fondo], 3 * DURA_PALABRA, 4);
    if (c.sucesos & S_MUERTE) this.tiembla(2, 220);
    else if (c.sucesos & S_HUNDIDO) this.tiembla(1, 120);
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

  deshaz(): void {
    if (!this.nivel || this.cuadro !== 'nada' || this.partida.ganada) return;
    this.ultimoToque = performance.now();
    this.cola = [];
    const antes = this.partida.deshace();
    if (!antes) { this.app.sonido.tope(); return; }
    this.app.sonido.deshace();
    this.destellaBorde([CIAN + BRILLO, this.tema.borde, NEGRO], 90, 2); // rebobinando la cinta
    this.pista = null;
    this.quita();
    if (!this.partida.perdida) this.mensaje = null;
    if (this.deshacerHasta >= 0 && this.partida.pasos <= this.deshacerHasta) {
      this.deshacerHasta = -1;
      this.mensaje = { texto: '¡AHORA SÍ! DESDE AQUÍ SE PUEDE GANAR.', hasta: performance.now() + 5000 };
    }
    this.recuerda();
    this.anima(antes, this.partida.estado(), null, () => {});
  }

  /** Deja el tablero sin efectos a medias. */
  private quita(): void {
    this.efectos = [];
    this.lecturas = [];
    this.magia.clear();
  }

  private reinicia(): void {
    if (!this.nivel || this.cuadro === 'palabra') return;
    this.quita();
    this.app.sonido.boton();
    this.partida.reinicia();
    this.anim = null;
    this.cola = [];
    this.pista = null;
    this.mensaje = null;
    this.deshacerHasta = -1;
    this.motas = [];
    this.ganadoEn = 0;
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
    if (this.celebrando) { this.cuadro = 'ganado'; return; } // quien tenga prisa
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

  private gana(): void {
    const j = jugador();
    this.ganadoEn = performance.now();
    this.tilin = false;
    this.animo = ANIMOS[(this.numero * 7 + j.nombre.length + this.partida.pasos) % ANIMOS.length]!;
    this.cola = [];
    this.pista = null;
    this.mensaje = null;
    this.app.sonido.gana();
    for (const [x, y] of this.sitiosTu()) {
      [0, 130, 260].forEach((d, k) => this.efectos.push(onda(x, y, ARCOIRIS[k]!, this.ganadoEn + d, 46, 620)));
      this.efectos.push(chispas(x, y, AMARILLO + BRILLO, this.ganadoEn, 10));
    }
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
      if (k === 'Enter' || k === ' ') { if (this.cuadro === 'ganado') this.siguiente(); else if (this.celebrando) this.cuadro = 'ganado'; return true; }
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
    return !this.nivel || t < this.entrada + 900 || this.anim !== null || this.motas.length > 0 || this.golpe !== null
      || this.efectos.length > 0 || this.lecturas.length > 0 || this.magia.size > 0 || this.borde !== null
      || t < this.aterriza + 120 || t < this.temblor.hasta + 60 || this.sombra !== (this.partida.perdida ? 1 : 0)
      || this.cuadro !== this.cuadroVisto || t < this.cuadroDesde + DURA_CUADRO + 60 || this.hablando(t)
      // La fiesta va suave un rato; si se quedan mirándola, se ahorra batería.
      || (this.partida.ganada && t < this.ganadoEn + TARDA_CARTEL + 6000);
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
    if (this.celebrando && t > this.ganadoEn + TARDA_CARTEL) this.cuadro = 'ganado';

    const r = this.reparto();
    if (this.cuadro !== this.cuadroVisto) {
      this.cuadroVisto = this.cuadro;
      this.cuadroDesde = t;
    }
    this.pintaTele(l, r.tele, t);
    this.pintaMandos(l, r, t);
    this.pintaCabecera(l, r, t);
    if (this.cuadro !== 'nada') {
      ui.soloLoNuevo();
      const f = CALMA ? 1 : entre((t - this.cuadroDesde) / DURA_CUADRO);
      if (this.cuadro === 'pausa') this.vela(p.encima, r.tele, f);
      if (this.cuadro === 'ganado') this.pintaGanado(p.encima, r.tele, t);
      else if (this.cuadro === 'pausa') this.pintaPausa(p.encima, r.tele, t);
      else this.pintaPalabra(p.encima, t);
      if (f < 1) this.despliega(p.encima, f);
    }
  }

  /** Un velo de puntos negros sobre el tablero: el juego está parado. */
  private vela(o: Lienzo, zona: Hueco, f: number): void {
    for (let y = Math.floor(zona.y); y < zona.y + zona.h; y++) {
      for (let x = Math.floor(zona.x); x < zona.x + zona.w; x++) if ((x + y) % 2 && trama(x >> 1, y >> 1) < f) o.punto(x, y, NEGRO);
    }
  }

  /** Los cuadros se abren desde el centro, a saltos de ocho píxeles. */
  private despliega(o: Lienzo, f: number): void {
    const { x, y, w, h } = this.cuadroEn;
    const g = frena(f);
    const mw = Math.min(w / 2 - 8, 8 * Math.round((w / 2) * (1 - g) / 8));
    const mh = Math.min(h / 2 - 8, 8 * Math.round((h / 2) * (1 - g) / 8));
    const color = o.px[y * o.ancho + x]!;
    for (let j = y - 2; j < y + h + 2; j++) for (let i = x - 2; i < x + w + 2; i++) {
      if (i < x + mw || i >= x + w - mw || j < y + mh || j >= y + h - mh) o.punto(i, j, NADA);
    }
    o.marco(x + mw, y + mh, w - 2 * mw, h - 2 * mh, color, 2);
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
    const ganando = this.partida?.ganada && this.ganadoEn > 0;
    if (cargando) rayas(l, tele.x, tele.y, tele.w, tele.h, t, true);
    else if (ganando) {
      // Al ganar, el borde se llena de los colores del arcoíris.
      for (let y = 0; y < tele.h; y++) {
        const k = Math.floor((y + (t - this.ganadoEn) / 14) / 9);
        l.caja(tele.x, tele.y + y, tele.w, 1, ARCOIRIS[k % 4]!);
      }
    } else if (this.borde && t < this.borde.hasta) franjas(l, tele.x, tele.y, tele.w, tele.h, t, this.borde.colores, this.borde.alto);
    else {
      this.borde = null;
      l.caja(tele.x, tele.y, tele.w, tele.h, color);
    }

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
    const hueco = { ...(this.mensajeEncima ? sin : con) };
    if (t < this.temblor.hasta) {
      const k = Math.floor(t / 28);
      hueco.x += (k % 2 ? 1 : -1) * this.temblor.fuerza;
      hueco.y += (k % 3 ? 1 : -1) * this.temblor.fuerza * 0.5;
    }
    const { l: b, en } = p.ponTablero(bw, bh, hueco);
    this.zonaTablero = { ...en, celda: en.w / ancho };
    const [mx, my] = [Math.floor(en.x) - 2, Math.floor(en.y) - 2];
    if (!cargando && !ganando && !this.borde) this.apagaBorde(l, tele, my, Math.ceil(en.h) + 5);
    l.caja(mx, my, Math.ceil(en.w) + 5, Math.ceil(en.h) + 5, NEGRO);
    if (color === NEGRO && !cargando && !ganando) l.marco(mx - 1, my - 1, Math.ceil(en.w) + 7, Math.ceil(en.h) + 7, BLANCO);
    this.pintaPartida(b, t);
  }

  /** En un móvil de pie sobra mucho borde por arriba y por abajo: lejos del tablero se va apagando con la trama. */
  private apagaBorde(l: Lienzo, tele: Hueco, y: number, alto: number): void {
    const entero = 14;
    for (let j = tele.y; j < tele.y + tele.h; j++) {
      const lejos = Math.max(y - j, j - (y + alto)) - entero;
      if (lejos <= 0) continue;
      const f = Math.min(0.9, lejos / 64);
      for (let i = tele.x; i < tele.x + tele.w; i++) if (trama(i, j) < f) l.punto(i, j, NEGRO);
    }
  }

  private pintaPartida(b: Lienzo, t: number): void {
    b.borra();
    if (t < this.entrada || this.cuadro === 'palabra') return;
    const { ancho } = this.nivel!;
    const bobo = jugador().color;
    const { anim } = this;
    const vista = anim ? anim.vista : vistaDe(this.partida.motor);
    const avance = anim ? Math.min(1, (t - anim.empieza) / anim.dura) : 1;

    const { motor } = this.partida;
    const { tipo } = vista;

    // Las piezas van apareciendo en diagonal, cada una con su trama.
    const llega = (c: number) => this.entrada + ((c % ancho) + Math.floor(c / ancho)) * 24;
    const naciendo = t < this.entrada + 900;
    if (this.golpe && t > this.golpe.t + 90) this.golpe = null;
    const { golpe } = this;
    const empujon = golpe ? Math.round(3 * Math.sin((Math.PI * (t - golpe.t)) / 90)) : 0;
    const tus = new Set(vista.reglas.filter((r) => r.objeto === palabraProp(PROP.TU)).map((r) => r.sujeto));
    const esTu = (i: number) => tus.has(tipo[i]!);
    const fiesta = this.partida.ganada && !anim;
    const bote = (i: number) => Math.abs(Math.sin((t - this.ganadoEn) / 130 + (esTu(i) ? 0 : i)));
    for (const [i, m] of this.magia) if (t > m.desde + DURA_MAGIA) this.magia.delete(i);

    // La palabra que se está leyendo da un saltito.
    const leyendo = new Set<number>();
    for (const q of this.lecturas) {
      const k = Math.floor((t - q.desde) / DURA_PALABRA);
      if (t >= q.desde && k < q.regla.celdas.length) leyendo.add(q.regla.celdas[k]!);
    }
    const quieto = t - this.ultimoToque;

    pintaTablero(b, vista, this.tema, 0, 0, {
      bobo, miraIzquierda: this.miraIzquierda, t, fiesta,
      foto: Math.floor(t / 260),
      fotoTu: anim ? (avance < 0.6 ? 1 : 0) : 0,
      oculta: naciendo ? (i) => t < llega(vista.pos[i]!) : undefined,
      funde: (i) => {
        const m = this.magia.get(i);
        if (m) return { de: imagenDe(m.de, bobo), f: entre((t - m.desde) / DURA_MAGIA) };
        if (!naciendo) return undefined;
        const f = (t - llega(vista.pos[i]!)) / DURA_APARECE;
        return f < 1 ? { de: null, f } : undefined;
      },
      gestoTu: (i) => {
        if (anim) return undefined;
        if (this.enPeligro(motor.pos[i]!)) return 'susto';
        if (quieto > SE_DUERME) return 'duerme';
        if (quieto > SE_ABURRE) {
          const k = t % 6400;
          if (k < 900) return 'derecha';
          if (k > 1100 && k < 2000) return 'arriba';
        }
        return t % 3300 < 130 ? 'parpadea' : undefined;
      },
      talla: (i) => {
        if (anim) {
          if (!anim.empuja || anim.dir < 0 || anim.desde[i] === vista.pos[i] || esPalabra(tipo[i]!)) return undefined;
          // Al empujar, quien empuja se encoge contra la cosa, y la cosa contra quien empuja.
          const d = avance < (esTu(i) ? 0.7 : 0.4) ? 2 : 0;
          return anim.dir % 2 ? [LADO + (d >> 1), LADO - d] : [LADO - d, LADO];
        }
        if (!esTu(i)) return undefined;
        if (golpe) return golpe.dir % 2 ? [LADO + (empujon >> 1), LADO - empujon] : [LADO - empujon, LADO];
        if (fiesta) return bote(i) < 0.3 ? [LADO + 2, LADO - 3] : undefined;
        const g = (t - this.aterriza) / 90;
        return g < 1 && this.salta(tipo[i]!) ? [LADO + 1, LADO - Math.round(2 * Math.sin(Math.PI * entre(g)))] : undefined;
      },
      mueve: (i) => {
        if (anim) {
          const a = anim.desde[i]!;
          const d = vista.pos[i]!;
          if (a === d || a === MUERTO) return [0, 0];
          const f = anim.empuja ? (1 - avance) ** 2 : 1 - avance;
          const sube = esTu(i) && !anim.empuja && anim.dir >= 0 ? Math.round(this.salta(tipo[i]!) * Math.sin(Math.PI * avance)) : 0;
          return [Math.round(((a % ancho) - (d % ancho)) * LADO * f), Math.round((Math.floor(a / ancho) - Math.floor(d / ancho)) * LADO * f) - sube];
        }
        if (leyendo.has(vista.pos[i]!) && esPalabra(tipo[i]!)) return [0, -2];
        if (fiesta && (esTu(i) || tipo[i]! <= COSA.ROBOT)) return [0, -Math.round(bote(i) * (esTu(i) ? 6 : 3))];
        if (esTu(i) && golpe) return [[empujon, 0], [0, empujon], [-empujon, 0], [0, -empujon]][golpe.dir] as [number, number];
        // Una cosa sin cara da un brinquito de vez en cuando: es la que eres tú.
        if (esTu(i) && tipo[i]! > COSA.ROBOT && !this.partida.perdida && t % 1800 < 240) return [0, -Math.round(2 * Math.sin((Math.PI * (t % 1800)) / 240))];
        return [0, 0];
      },
    });
    if (!anim && quieto > SE_DUERME && !this.partida.ganada && !this.partida.perdida) {
      // Junto a la lava no hay quien duerma.
      for (const [x, y] of this.sitiosTu()) if (!this.enPeligro((y / LADO) * ancho + x / LADO)) zetas(b, x, y, t);
    }

    this.pintaLecturas(b, t);
    this.efectos = this.efectos.filter((e) => t < e.empieza + e.dura);
    for (const e of this.efectos) if (t >= e.empieza) e.pinta(b, entre((t - e.empieza) / e.dura, 0, 0.9999));
    // Sin nadie a quien mover, se va el brillo del tablero. Al deshacer, vuelve.
    const quiere = this.partida.perdida && !anim ? 1 : 0;
    const paso = Math.min(0.2, (t - (this.tSombra || t)) / 350);
    this.tSombra = t;
    this.sombra = quiere ? Math.min(1, this.sombra + paso) : Math.max(0, this.sombra - paso * 2);
    apaga(b, this.sombra);
    if (this.pista) this.pintaPista(b, t);

    const dt = Math.min(0.05, (t - (this.tMotas || t)) / 1000);
    this.tMotas = t;
    this.motas = this.motas.filter((m) => t < m.hasta);
    for (const m of this.motas) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.vy += 130 * dt * (m.hasta - this.ganadoEn > 1500 && this.partida.ganada ? 0.25 : 1);
      // Papelitos que dan vueltas al caer.
      const gira = Math.abs(Math.sin(t / 90 + m.vx));
      b.caja(Math.round(m.x), Math.round(m.y), Math.max(1, Math.round((m.grande + 1) * gira)), m.grande, m.color);
    }
  }

  private salta(tipo: number): number {
    return SALTO[tipo] ?? SALTO_NORMAL;
  }

  /** ¿Hay algo que mate justo al lado? */
  private enPeligro(celda: number): boolean {
    const { motor } = this.partida;
    const mata = (1 << PROP.MALO) | (1 << PROP.HUNDE);
    for (let d = 0; d < 4; d++) {
      const q = motor.vecino[d * motor.celdas + celda]!;
      if (q === MUERTO) continue;
      if (this.partida.en(q).some((v) => !esPalabra(v) && motor.props[v]! & mata)) return true;
    }
    return false;
  }

  /** Cada palabra de una frase nueva se enciende al leerla. Al acabar, se ve a quién afecta. */
  private pintaLecturas(b: Lienzo, t: number): void {
    const { ancho } = this.nivel!;
    const bobo = jugador().color;
    for (const q of this.lecturas) {
      const { regla } = q;
      const color = colorDe(regla.objeto, bobo) + BRILLO;
      const k = Math.floor((t - q.desde) / DURA_PALABRA);
      if (t < q.desde) continue;
      regla.celdas.forEach((c, i) => {
        if (i > k) return;
        enciende(b, { ...regla, celdas: [c] }, ancho, i === k ? BLANCO + BRILLO : color);
        const [x, y] = this.xy(c);
        if (i === k) b.invierte(x + 1, y - 1, LADO - 2, LADO - 2, color);
      });
      if (k >= regla.celdas.length && !q.hecha) {
        q.hecha = true;
        const { motor } = this.partida;
        const suyos: number[] = [];
        for (let i = 0; i < motor.n; i++) if (motor.tipo[i] === regla.sujeto && motor.pos[i] !== MUERTO) suyos.push(motor.pos[i]!);
        const importa = regla.objeto === palabraProp(PROP.TU) || regla.objeto === palabraProp(PROP.META);
        for (const c of suyos.slice(0, 16)) {
          this.efectos.push(chispas(...this.xy(c), color, t, suyos.length > 6 ? 3 : 6));
          if (importa) this.efectos.push(onda(...this.xy(c), color, t, 14, 320));
        }
      }
    }
    this.lecturas = this.lecturas.filter((q) => t < q.desde + q.regla.celdas.length * DURA_PALABRA + 260);
  }

  /** ¿Están saliendo todavía las letras de lo que dice Bobo? */
  private hablando(t: number): boolean {
    return this.dicho.texto.length > 0 && t < this.dicho.desde + [...this.dicho.texto].length * 9 + 60;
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
      l.fina('48K', c.w - 46 - anchoFina('48K'), c.y + 4, GOMA_LUZ);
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
    if (texto !== this.dicho.texto) this.dicho = { texto, desde: t };
    if (!texto || this.partida?.ganada) return;
    // Las letras van saliendo una a una. El sitio de cada una se sabe desde el principio.
    let quedan = Math.ceil((t - this.dicho.desde) / 9);
    const dice = (f: string) => {
      const trozo = [...f].slice(0, Math.max(0, quedan)).join('');
      quedan -= [...f].length;
      return trozo;
    };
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
      filas.forEach((f, i) => l.texto(dice(f), p.tumbada ? m.x + 3 : Math.round(m.x + m.w / 2 - (anchoTexto(f) - 2) / 2), y + 3 + i * 10, BLANCO + BRILLO));
    } else {
      // Si no cabe con la letra gruesa, con la fina.
      filas = renglonesFinos(texto, m.w - 6);
      const h = filas.length * 9 + 4;
      l.caja(m.x, m.y, m.w, h, NEGRO);
      filas.forEach((f, i) => l.fina(dice(f), m.x + 3, m.y + 3 + i * 9, BLANCO + BRILLO));
    }
  }

  // ------------------------------------------------------------------ cuadros

  private caja(o: Lienzo, tele: Hueco, w: number, h: number, color: number): Hueco {
    const { ancho, alto } = this.app.pantalla;
    const x = Math.round(Math.max(2, Math.min(ancho - w - 2, tele.x + tele.w / 2 - w / 2)));
    const y = Math.round(Math.max(2, Math.min(alto - h - 2, tele.y + tele.h / 2 - h / 2)));
    o.caja(x - 2, y - 2, w + 4, h + 4, NEGRO);
    o.marco(x, y, w, h, color, 2);
    this.cuadroEn = { x, y, w, h };
    return this.cuadroEn;
  }

  private pintaGanado(o: Lienzo, tele: Hueco, t: number): void {
    const { ui } = this.app;
    const sinAyuda = !this.partida.pistas;
    const sobra = this.partida.pasos - this.nivel!.pasos;
    const conMejor = this.nivel!.pasos > 0;
    const frase = conMejor && sobra < 0 ? '¡LE HAS GANADO AL ORDENADOR!' : conMejor && sobra === 0 ? '¡NI UN PASO DE MÁS!' : '';
    const ultima = this.modo === ESCUELA && this.numero === NUM_LECCIONES;
    const h = 142 + (frase ? 12 : 0) + (this.propone ? 30 : ultima ? 14 : 0);
    const c = this.caja(o, tele, 184, h, AMARILLO + BRILLO);
    const cx = c.x + c.w / 2;
    let y = c.y + 12;
    // Cada letra de un color, cambiando sin parar.
    const letras = [...this.animo];
    const zoom = letras.length <= 10 ? 2 : 1;
    letras.forEach((q, i) => o.texto(q, Math.round(cx - (letras.length * 8 * zoom) / 2) + i * 8 * zoom, y, 9 + ((i + Math.floor(t / 110)) % 6), zoom));
    y += 8 * zoom + 8;
    // La estrella cae del cielo y Bobo la bota con la cabeza.
    const t2 = t - this.cuadroDesde - DURA_CUADRO;
    const cae = entre(t2 / 260);
    const bota = Math.abs(Math.sin(Math.max(0, t2 - 260) / 210));
    const arriba = t2 > 260 && bota > 0.3;
    o.dibuja(FESTEJO[arriba ? 1 : 0]!, Math.round(cx - 12), y + 15 - (arriba ? Math.round(bota * 3) : 0), { bobo: jugador().color });
    if (t2 > 260 && !this.tilin) {
      this.tilin = true;
      this.app.sonido.estrella();
    }
    if (t2 > 0) {
      const ey = Math.round(y + 1 - 40 * (1 - cae) ** 2 * (1 - cae) - (t2 > 260 ? bota * 5 : 0));
      if (ey > c.y + 2) {
        o.dibuja(icono('estrella'), Math.round(cx - 8), ey, sinAyuda ? {} : { tinta: BLANCO });
        if (sinAyuda) cruz(o, Math.round(cx) + 3, ey + 4, destello((t2 % 1500) / 480), BLANCO + BRILLO);
      }
    }
    for (let k = 0; k < 6; k++) {
      // Chispitas a los lados.
      const g = ((t2 / 900 + k / 6) % 1);
      if (t2 > 260 && sinAyuda) cruz(o, Math.round(cx + (k % 2 ? 1 : -1) * (22 + g * 26)), Math.round(y + 24 - Math.sin(g * Math.PI) * (10 + k * 2)), Math.min(2, destello(g)), 9 + ((k + Math.floor(t2 / 900)) % 6));
    }
    y += 45;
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
    const f = ui.cartel(o, { id: 'siguiente', x: c.x + 60, y: by, w: c.w - 68, h: 34, color: VERDE + BRILLO, lleno: true, brilla: true, al: () => this.siguiente() });
    const rotulo = this.haySiguiente() ? 'SIGUIENTE' : 'AL MENÚ';
    o.texto(rotulo, c.x + 68, by + 13, f ? NEGRO : VERDE + BRILLO);
    o.dibuja(icono('arriba'), c.x + c.w - 30, by + 9, { giro: 1, tinta: f ? NEGRO : VERDE + BRILLO });
    const f2 = ui.cartel(o, { id: 'otravez', x: c.x + 8, y: by, w: 46, h: 34, color: BLANCO + BRILLO, al: () => this.reinicia() });
    o.dibuja(icono('reiniciar'), c.x + 23, by + 9, f2 ? { tinta: NEGRO } : {});
    // Quien quiera irse, tiene la tecla de menú arriba.
    const m = this.reparto().cabecera;
    ui.registra({ id: 'menu', x: m.x, y: m.y, w: 34, h: 24, al: () => { this.app.sonido.boton(); this.app.ve(new Menu(this.app)); } });
  }

  private pintaPausa(o: Lienzo, tele: Hueco, t: number): void {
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
    o.dibuja(gestoDe(COSA.BOBO, 'duerme')!, c.x + 26, c.y + 5, { bobo: jugador().color });
    zetas(o, c.x + 26, c.y + 8, t);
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
    ui.cartel(o, { id: 'vale', x: c.x + Math.round(w / 2) - 50, y: c.y + h - 36, w: 100, h: 28, color: VERDE + BRILLO, lleno: true, brilla: true, texto: '¡VALE!', al: () => this.cierraPalabra() });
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

