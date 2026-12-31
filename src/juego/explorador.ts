// Explorador: recorre TODOS los tableros a los que se puede llegar en un nivel, y los une en un mapa.
//
// Con el mapa completo se sabe todo del nivel: si se puede ganar, desde dónde ya no se puede, y qué
// ideas son imprescindibles (si al quitar del mapa todo lo que usa una idea ya no se llega a ganar,
// es que hacía falta).
//
// Pasear por suelo libre no cambia nada, así que cada nodo es "el tablero justo después de que algo
// haya cambiado". Dos nodos con las mismas cosas en el mismo sitio y TÚ en la misma zona son el mismo.

import {
  B_ABRE, B_DURO, B_EMPUJA, B_PUERTA, B_TU, DIRS, MUERTO, S_ABIERTO, S_EMPUJON, S_GANA, S_HUNDIDO, S_MUERTE, S_TRANSFORMA,
  type Dir, type FotoReglas, type Motor,
} from './motor.ts';
import { NUM_TIPOS, PROP, TXT_NOMBRE, esPalabra } from './palabras.ts';
import { Azar } from './azar.ts';

/** Con estas propiedades, TÚ cambia cosas solo con andar: hay que ir paso a paso. */
const TU_RARO = (1 << PROP.META) | (1 << PROP.HUNDE) | (1 << PROP.MALO) | (1 << PROP.CIERRA);

const Z1 = new Int32Array(NUM_TIPOS * 256);
const Z2 = new Int32Array(NUM_TIPOS * 256);
{
  const azar = new Azar(48, 1982);
  for (let i = 0; i < Z1.length; i++) {
    Z1[i] = azar.bruto() | 0;
    Z2[i] = azar.bruto() | 0;
  }
}

/** Separa, en la tabla, los tableros a medio cambiar de los que ya han terminado de hacerlo. */
const A_MEDIAS = 0x5bd1e995;

/** Una jugada que lleva a la victoria no lleva a ningún nodo. */
export const VICTORIA = -1;
/** La jugada no empuja nada, o empuja varias cosas a la vez. */
export const SIN_PIEZA = 255;

// Lo que pasa en una jugada (se combinan).
export const J_EMPUJA = 1;
/** Se hunde una cosa. */
export const J_HUNDE = 2;
/** Se hunde una palabra. */
export const J_HUNDE_PALABRA = 4;
/** Desaparece alguno de los que eran TÚ, pero queda otro. */
export const J_PIERDE = 8;
export const J_ABRE = 16;
export const J_TRANSFORMA = 32;

export class Explorador {
  readonly max: number;
  nodos = 0;
  jugadas = 0;
  /** ¿Se ha encontrado alguna manera de ganar? */
  gana = false;
  /** Tableros mirados desde que existe: mide el trabajo hecho, igual en todos los aparatos. */
  gastado = 0;

  // Por nodo
  private estados = new Uint8Array(0);
  private tam = 0;
  /** El nodo del que es una copia (o él mismo). */
  readonly igual: Int32Array;
  /** Dónde empiezan sus jugadas; acaban donde empiezan las del siguiente. */
  readonly primera: Int32Array;
  /** Qué reglas valen: un índice de `conjuntos`. */
  readonly reglas: Int32Array;
  /** A cuántos se mueve a la vez. */
  readonly cuantos: Uint8Array;
  /** Si algo se va a transformar en el próximo paso ("el muro es roca" y "la roca es muro" no paran nunca). */
  readonly inquieto: Uint8Array;

  // Por jugada
  readonly hasta: Int32Array;
  readonly desde: Uint8Array;
  readonly dir: Uint8Array;
  /** Qué objeto se empuja. */
  readonly pieza: Uint8Array;
  /** Qué pasa: J_EMPUJA, J_HUNDE... */
  readonly que: Uint8Array;
  /** Reglas que quedan tras la jugada. */
  readonly tras: Int32Array;

  /** Los distintos conjuntos de reglas que han salido, cada regla como sujeto · 256 + objeto. */
  conjuntos: number[][] = [];
  private readonly porFirma = new Map<number, number>();
  private fotos: FotoReglas[] = [];

  // Tabla de dispersión, con doble comprobación de 32 bits
  private readonly mascara: number;
  private readonly tA: Int32Array;
  private readonly tB: Int32Array;
  private readonly tV: Int32Array;
  private readonly tQ: Uint8Array;

  private base = new Uint8Array(0);
  private readonly suelo = new Uint8Array(256);
  private readonly quien = new Int16Array(256);
  private readonly vista = new Uint8Array(256);
  private readonly cola = new Uint8Array(256);

  constructor(max: number) {
    this.max = max;
    const jugadas = max * 12;
    this.igual = new Int32Array(max + 1);
    this.primera = new Int32Array(max + 2);
    this.reglas = new Int32Array(max + 1);
    this.cuantos = new Uint8Array(max + 1);
    this.inquieto = new Uint8Array(max + 1);
    this.hasta = new Int32Array(jugadas);
    this.desde = new Uint8Array(jugadas);
    this.dir = new Uint8Array(jugadas);
    this.pieza = new Uint8Array(jugadas);
    this.que = new Uint8Array(jugadas);
    this.tras = new Int32Array(jugadas);
    const cabida = 1 << (33 - Math.clz32(max * 2));
    this.mascara = cabida - 1;
    this.tA = new Int32Array(cabida);
    this.tB = new Int32Array(cabida);
    this.tV = new Int32Array(cabida);
    this.tQ = new Uint8Array(cabida);
  }

  /** El nodo donde empieza el nivel. */
  get inicio(): number { return this.igual[0]!; }

  /**
   * Recorre el nivel. Devuelve falso si es demasiado grande; aun así, lo recorrido hasta ahí vale.
   * Con `soloSiGana`, para en cuanto encuentra una manera de ganar.
   */
  explora(m: Motor, inicial: Uint8Array, max = this.max, soloSiGana = false): boolean {
    this.gana = false;
    this.tam = 2 * m.n;
    if (this.estados.length < (this.max + 1) * this.tam) this.estados = new Uint8Array((this.max + 1) * this.tam);
    if (this.base.length !== this.tam) this.base = new Uint8Array(this.tam);
    this.nodos = this.jugadas = 0;
    this.conjuntos = [];
    this.fotos = [];
    this.porFirma.clear();
    this.medios = 0;
    this.tV.fill(-1);
    m.carga(inicial);
    this.mete(m, inicial);
    let cabe = true;
    for (let i = 0; i < this.nodos; i++) {
      this.primera[i] = this.jugadas;
      if (cabe && !(soloSiGana && this.gana)) cabe = this.expande(m, i, max);
    }
    this.primera[this.nodos] = this.jugadas;
    this.gastado += this.nodos;
    for (let j = 0; j < this.jugadas; j++) if (this.hasta[j]! >= 0) this.hasta[j] = this.igual[this.hasta[j]!]!;
    return cabe;
  }

  estado(nodo: number): Uint8Array {
    return this.estados.subarray(nodo * this.tam, (nodo + 1) * this.tam);
  }

  private busca(a: number, b: number): number {
    for (let k = (a ^ (a >>> 15)) & this.mascara; ; k = (k + 1) & this.mascara) {
      const v = this.tV[k]!;
      if (v < 0) return v;
      if (this.tA[k] === a && this.tB[k] === b) {
        this.hallado = k;
        return v;
      }
    }
  }
  private hallado = 0;
  /** Cuántos tableros a medio cambiar hay en la tabla. */
  private medios = 0;

  private apunta(a: number, b: number, v: number, que: number): void {
    let k = (a ^ (a >>> 15)) & this.mascara;
    while (this.tV[k]! >= 0) k = (k + 1) & this.mascara;
    this.tA[k] = a;
    this.tB[k] = b;
    this.tV[k] = v;
    this.tQ[k] = que;
  }

  private hA = 0;
  private hB = 0;

  /** Nodo de ese estado, nuevo o ya conocido. Deja su huella en hA y hB. */
  private mete(m: Motor, estado: Uint8Array): number {
    const { n } = m;
    let a = 0;
    let b = 0;
    for (let i = 0; i < n; i++) {
      const p = estado[n + i]!;
      if (p === MUERTO) continue;
      const z = estado[i]! * 256 + p;
      a = (a + Z1[z]!) | 0;
      b = (b + Z2[z]!) | 0;
    }
    this.hA = a;
    this.hB = b;
    let nodo = this.busca(a, b);
    if (nodo < 0) {
      nodo = this.nodos++;
      this.estados.set(estado, nodo * this.tam);
      this.igual[nodo] = nodo;
      this.reglas[nodo] = this.conjunto(m);
      this.inquieto[nodo] = this.vaACambiar(m) ? 1 : 0;
      this.apunta(a, b, nodo, J_EMPUJA);
    }
    return nodo;
  }

  /** ¿Queda algo por transformarse? */
  private vaACambiar(m: Motor): boolean {
    if (!m.hayTransforma) return false;
    for (let i = 0; i < m.n; i++) if (m.pos[i] !== MUERTO && !esPalabra(m.tipo[i]!) && m.transforma[m.tipo[i]!]! >= 0) return true;
    return false;
  }

  /** Índice del conjunto de reglas que tiene ahora el motor. */
  private conjunto(m: Motor): number {
    let i = this.porFirma.get(m.firma);
    if (i === undefined) {
      i = this.conjuntos.length;
      this.porFirma.set(m.firma, i);
      this.fotos.push(m.fotoReglas());
      const lista: number[] = [];
      for (let s = 0; s < TXT_NOMBRE; s++) {
        for (let p = 0; p < 8; p++) if ((m.props[s]! >> p) & 1) lista.push(s * 256 + 64 + p);
        if (m.transforma[s]! >= 0) lista.push(s * 256 + TXT_NOMBRE + m.transforma[s]!);
      }
      this.conjuntos.push(lista);
    }
    return i;
  }

  private expande(m: Motor, nodo: number, max: number): boolean {
    const { tam, base, suelo, vista, cola, quien } = this;
    const { n, tipo, pos, celdas, vecino } = m;
    if (this.jugadas + 4 * celdas > this.hasta.length) return false; // no caben todas sus jugadas
    const o = nodo * tam;
    for (let i = 0; i < tam; i++) base[i] = this.estados[o + i]!;
    const foto = this.fotos[this.reglas[nodo]!]!;
    const { firma } = foto;
    m.estado.set(base);
    if (m.firma !== firma) m.ponReglas(foto);

    let tu = -1;
    let cuantos = 0;
    for (let i = 0; i < n; i++) {
      if (pos[i] === MUERTO) continue;
      const t = tipo[i]!;
      if (m.bits[t]! & B_TU) { tu = i; cuantos++; }
    }
    this.cuantos[nodo] = cuantos;
    if (cuantos === 0) return true;

    let pasoAPaso = cuantos > 1 || this.inquieto[nodo] === 1 || (m.props[tipo[tu]!]! & TU_RARO) !== 0;
    const inicio = pos[tu]!;
    const tipoTu = tipo[tu]! * 256;
    const abro = (m.bits[tipo[tu]!]! & B_ABRE) !== 0;
    if (!pasoAPaso) {
      pos[tu] = MUERTO;
      m.llenaRejilla();
      suelo.set(m.rejilla);
      // Si está encima de algo que ahora se empuja, puede bajarse, pero no volver a subir.
      if (suelo[inicio] !== 0) {
        pasoAPaso = true;
        pos[tu] = inicio;
      }
    }
    if (pasoAPaso) {
      for (const d of DIRS) {
        m.estado.set(base);
        if (m.firma !== firma) m.ponReglas(foto);
        if (!m.paso(d)) continue;
        if (!this.anota(m, MUERTO, d, SIN_PIEZA, max)) return false;
      }
      return true;
    }

    // Hasta dónde se llega andando.
    vista.fill(0, 0, celdas);
    vista[inicio] = 1;
    cola[0] = inicio;
    let fin = 1;
    let menor = inicio;
    for (let k = 0; k < fin; k++) {
      const c = cola[k]!;
      for (let lado = c; lado < 4 * celdas; lado += celdas) {
        const v = vecino[lado]!;
        if (v === MUERTO || suelo[v] !== 0 || vista[v]) continue;
        vista[v] = 1;
        cola[fin++] = v;
        if (v < menor) menor = v;
      }
    }

    // Huella de todo menos TÚ, y qué pieza se empuja en cada casilla (-2 si hay varias).
    let ha = 0;
    let hb = 0;
    quien.fill(-1, 0, celdas);
    for (let i = 0; i < n; i++) {
      const p = pos[i]!;
      if (p === MUERTO) continue;
      const z = tipo[i]! * 256 + p;
      ha = (ha + Z1[z]!) | 0;
      hb = (hb + Z2[z]!) | 0;
      if (m.bits[tipo[i]!]! & B_EMPUJA) quien[p] = quien[p] === -1 ? i : -2;
    }
    if (menor !== inicio) {
      // Mismas cosas en el mismo sitio y TÚ en la misma zona: se deja para el nodo que lo tiene en la primera casilla.
      const a = (ha + Z1[tipoTu + menor]!) | 0;
      const b = (hb + Z2[tipoTu + menor]!) | 0;
      let otro = this.busca(a, b);
      if (otro < 0) {
        if (this.nodos >= max) return false;
        otro = this.nodos++;
        const q = otro * tam;
        for (let i = 0; i < tam; i++) this.estados[q + i] = base[i]!;
        this.estados[q + n + tu] = menor;
        this.igual[otro] = otro;
        this.reglas[otro] = this.reglas[nodo]!;
        this.inquieto[otro] = 0;
        this.apunta(a, b, otro, J_EMPUJA);
      }
      this.igual[nodo] = otro;
      return true;
    }

    for (let k = 0; k < fin; k++) {
      const c = cola[k]!;
      for (const dd of DIRS) {
        const lado = dd * celdas;
        const v = vecino[lado + c]!;
        if (v === MUERTO || suelo[v] === 0 || suelo[v]! & B_DURO || (suelo[v]! & B_PUERTA && !abro)) continue;
        const pieza = suelo[v]! & B_PUERTA ? -1 : quien[v]!;

        // Antes de calcular nada: ¿dónde quedarían las cosas? Si ese tablero ya ha salido, no hay más que hablar.
        let a = (ha + Z1[tipoTu + v]!) | 0;
        let b = (hb + Z2[tipoTu + v]!) | 0;
        let x = v;
        let claro = true;
        let llave = abro; // ¿abriría una puerta lo que va delante?
        for (;;) {
          // El mismo orden que en Motor.mueve: primero lo duro, luego las puertas y luego lo que se empuja.
          const s = suelo[x]!;
          if (s & B_DURO || (s & B_PUERTA && !llave)) { x = MUERTO; break; }
          if (s & B_PUERTA || !(s & B_EMPUJA)) break;
          const i = quien[x]!;
          const y = vecino[lado + x]!;
          if (y === MUERTO) { x = MUERTO; break; }
          if (i < 0) { claro = false; break; }
          const t = base[i]! * 256;
          a = (a + Z1[t + y]! - Z1[t + x]!) | 0;
          b = (b + Z2[t + y]! - Z2[t + x]!) | 0;
          x = y;
          llave = ((foto.bits[base[i]!] ?? 0) & B_ABRE) !== 0;
        }
        if (x === MUERTO) continue; // no se puede empujar
        if (claro) {
          let ya = this.medios ? this.busca(a ^ A_MEDIAS, b) : -1;
          if (ya < 0) {
            ya = this.busca(a, b);
            if (ya >= 0 && this.inquieto[ya]) ya = -1;
          }
          if (ya >= 0) {
            this.jugada(ya, c, dd, pieza < 0 ? SIN_PIEZA : pieza, this.tQ[this.hallado]!, -1);
            continue;
          }
        }
        m.estado.set(base);
        if (m.firma !== firma) m.ponReglas(foto);
        pos[tu] = c;
        if (!m.pasoDe(tu, dd)) continue;
        const antes = this.jugadas;
        if (!this.anota(m, c, dd, pieza < 0 ? SIN_PIEZA : pieza, max)) return false;
        // Si además ha pasado algo (se hunde, se abre...), se recuerda también cómo se llegó.
        if (claro && this.jugadas > antes && this.hasta[antes]! >= 0 && (a !== this.hA || b !== this.hB) && this.medios < this.mascara >> 1) {
          this.medios++;
          this.apunta(a ^ A_MEDIAS, b, this.hasta[antes]!, this.que[antes]!);
        }
      }
    }
    return true;
  }

  /** Apunta la jugada que acaba de hacer el motor. Las que dejan el tablero sin TÚ no cuentan. */
  private anota(m: Motor, desde: number, dir: Dir, pieza: number, max: number): boolean {
    const { sucesos, n, tipo, pos } = m;
    let que = sucesos & S_EMPUJON ? J_EMPUJA : 0;
    if (sucesos & S_HUNDIDO) {
      for (let i = 0; i < n; i++) {
        if (pos[i] === MUERTO && this.base[n + i] !== MUERTO && m.causa[i] === S_HUNDIDO) que |= esPalabra(tipo[i]!) ? J_HUNDE_PALABRA : J_HUNDE;
      }
    }
    if (sucesos & S_MUERTE) que |= J_PIERDE;
    if (sucesos & S_ABIERTO) que |= J_ABRE;
    if (sucesos & S_TRANSFORMA) que |= J_TRANSFORMA;
    if (sucesos & S_GANA) {
      this.gana = true;
      this.jugada(VICTORIA, desde, dir, pieza, que, this.conjunto(m));
      return true;
    }
    if (!m.hayTu()) return true;
    if (this.nodos >= max) return false;
    this.jugada(this.mete(m, m.estado), desde, dir, pieza, que, -1);
    return true;
  }

  private jugada(hasta: number, desde: number, dir: number, pieza: number, que: number, tras: number): void {
    const j = this.jugadas++;
    this.hasta[j] = hasta;
    this.desde[j] = desde;
    this.dir[j] = dir;
    this.pieza[j] = pieza;
    this.que[j] = que;
    this.tras[j] = tras;
  }
}
