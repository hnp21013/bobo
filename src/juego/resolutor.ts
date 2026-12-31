// Resolutor: encuentra una solución corta de un nivel, o demuestra que no la tiene.
//
// Es una búsqueda de Dijkstra, pero no paso a paso. Pasear por suelo libre no cambia nada, así
// que cada nodo es "el tablero justo después de que algo haya cambiado", y entre un nodo y el
// siguiente se inunda el suelo libre para ver hasta dónde llega TÚ y qué puede empujar desde ahí.
// Dos nodos con las mismas cosas en el mismo sitio y TÚ en la misma zona de suelo se exploran una
// sola vez: por eso la solución es corta, pero no siempre la más corta posible.
//
// Los niveles grandes se resuelven por partes (romper el muro, abrir la puerta...): así el trabajo
// de cada parte se suma en vez de multiplicarse. Además, en cada parte solo se deja empujar lo que
// interviene en ella.

import {
  B_DURO, B_EMPUJA, B_PUERTA, B_TU, DIRS, MUERTO, S_EMPUJON, S_GANA, S_PALABRA, type Dir, type Motor,
} from './motor.ts';
import { NUM_TIPOS, PROP, TXT_PROP, esPropiedad } from './palabras.ts';
import { Azar } from './azar.ts';

const SOLO_TU = ~((1 << PROP.TU) | (1 << PROP.DURO) | (1 << PROP.EMPUJA));

const Z1 = new Int32Array(NUM_TIPOS * 256);
const Z2 = new Int32Array(NUM_TIPOS * 256);
{
  const azar = new Azar(48, 1982);
  for (let i = 0; i < Z1.length; i++) {
    Z1[i] = azar.bruto() | 0;
    Z2[i] = azar.bruto() | 0;
  }
}

/** Un objetivo intermedio: que una regla esté (o no) activa, o que desaparezca algo de un tipo. */
export type Objetivo =
  | { regla: readonly [sujeto: number, objeto: number]; activa: boolean }
  | { quita: number };

export interface Parte {
  objetivo: Objetivo;
  /** Lo único que hace falta empujar para conseguirlo. */
  mueve: number[];
}

export interface Jugada {
  /** Casilla desde la que se hace el movimiento que cambia algo. */
  desde: number;
  dir: Dir;
}

export interface Resultado {
  estado: 'resuelto' | 'imposible' | 'desconocido';
  /** Todos los pasos de la solución. */
  pasos: Dir[];
  /** Solo los movimientos que cambian algo. */
  jugadas: Jugada[];
  /** Pasos, más un recargo por cada tanda de empujones. */
  coste: number;
  /** Tableros que se han explorado. */
  nodos: number;
}

export interface Exploracion {
  completa: boolean;
  nodos: number;
  /** De cada cien tableros a los que se puede llegar, en cuántos aún se puede ganar. */
  salvables: number;
}

// Cambiar de cosa que empujar cuesta como varios pasos: así salen antes las soluciones sencillas de
// entender, y se exploran muchos menos tableros.
const TANDA = 3;
const HAZ = 8;

/** Sucesos que no pueden dejar el tablero sin TÚ. */
const S_SIN_RIESGO = S_EMPUJON | S_PALABRA;

const GANA = 1;
const CUMPLE = 2;
const HECHO = 4;

/** Tabla de dispersión de nodos, con doble comprobación de 32 bits. */
class Tabla {
  private t = new Int32Array(1024).fill(-1);
  private h1: number[] = [];
  private h2: number[] = [];
  private v: number[] = [];

  vacia(): void {
    this.t.fill(-1);
    this.h1.length = this.h2.length = this.v.length = 0;
  }

  busca(a: number, b: number): number {
    const m = this.t.length - 1;
    for (let k = (a ^ (a >>> 15)) & m; ; k = (k + 1) & m) {
      const i = this.t[k]!;
      if (i < 0) return -1;
      if (this.h1[i] === a && this.h2[i] === b) return this.v[i]!;
    }
  }

  /** Apunta el valor si es menor que el que había. Devuelve falso si no mejora nada. */
  mejora(a: number, b: number, valor: number): boolean {
    const m = this.t.length - 1;
    for (let k = (a ^ (a >>> 15)) & m; ; k = (k + 1) & m) {
      const i = this.t[k]!;
      if (i < 0) break;
      if (this.h1[i] === a && this.h2[i] === b) {
        if (this.v[i]! <= valor) return false;
        this.v[i] = valor;
        return true;
      }
    }
    this.mete(a, b, valor);
    return true;
  }

  mete(a: number, b: number, valor: number): void {
    this.h1.push(a);
    this.h2.push(b);
    this.v.push(valor);
    if (this.v.length * 2 > this.t.length) {
      this.t = new Int32Array(this.t.length * 4).fill(-1);
      for (let i = 0; i < this.v.length; i++) this.coloca(this.h1[i]!, i);
    } else {
      this.coloca(a, this.v.length - 1);
    }
  }

  private coloca(a: number, i: number): void {
    const m = this.t.length - 1;
    let k = (a ^ (a >>> 15)) & m;
    while (this.t[k]! >= 0) k = (k + 1) & m;
    this.t[k] = i;
  }
}

export class Resolutor {
  private readonly m: Motor;
  private readonly tam: number;

  // Nodos: tablero, coste, de dónde viene y con qué movimiento.
  private cabida = 512;
  private estados: Uint8Array;
  private coste = new Int32Array(this.cabida);
  private padre = new Int32Array(this.cabida);
  private desde = new Uint8Array(this.cabida);
  private dir = new Uint8Array(this.cabida);
  private marca = new Uint8Array(this.cabida);
  private nodos = 0;
  private explorados = 0;

  private readonly vistos = new Tabla();
  private readonly cerrados = new Tabla();
  private readonly previos = new Tabla();
  private cubetas: number[][] = [];

  private tope = Infinity;
  private parte: Objetivo | null = null;
  private cuantosAntes = 0;

  private readonly base: Uint8Array;
  private readonly suelo: Uint8Array;
  private readonly dist: Int16Array;
  private readonly cola: Uint8Array;
  private readonly quien: Int16Array;

  constructor(motor: Motor) {
    this.m = motor;
    this.tam = 2 * motor.n;
    this.estados = new Uint8Array(this.cabida * this.tam);
    this.base = new Uint8Array(this.tam);
    this.suelo = new Uint8Array(motor.celdas);
    this.quien = new Int16Array(motor.celdas);
    this.dist = new Int16Array(motor.celdas);
    this.cola = new Uint8Array(motor.celdas);
  }

  /**
   * Busca una solución explorando como mucho `max` tableros. Si ya se conoce una de coste `tope`,
   * deja de buscar cuando no puede mejorarla, y entonces responde 'imposible'.
   */
  resuelve(inicial: Uint8Array, max: number, tope = Infinity): Resultado {
    this.m.soloMueve(null);
    this.reinicia();
    this.tope = tope;
    this.mete(inicial, 0, -1, MUERTO, 0, 0);
    const metas = this.recorre(1, max);
    if (metas.length) return this.reconstruye(metas[0]!);
    return { estado: this.explorados >= max ? 'desconocido' : 'imposible', pasos: [], jugadas: [], coste: 0, nodos: this.explorados };
  }

  /**
   * Busca una solución cumpliendo antes, en orden, cada una de las partes. De cada parte se
   * guardan hasta HAZ maneras distintas de cumplirla, por si alguna estropea lo que viene luego.
   * `origen` es el tablero al empezar el nivel, para saber qué partes se han cumplido ya.
   */
  resuelvePorPartes(inicial: Uint8Array, partes: readonly Parte[], alFinal: readonly number[], max: number, origen = inicial): Resultado {
    try {
      return this.porPartes(inicial, partes, alFinal, max, origen);
    } finally {
      this.m.soloMueve(null);
    }
  }

  private porPartes(inicial: Uint8Array, partes: readonly Parte[], alFinal: readonly number[], max: number, origen: Uint8Array): Resultado {
    this.reinicia();
    let puntas = [this.mete(inicial, 0, -1, MUERTO, 0, 0)];
    let total = 0;
    for (let i = 0; i <= partes.length; i++) {
      const parte = partes[i]?.objetivo ?? null;
      this.m.soloMueve(partes[i]?.mueve ?? alFinal);
      this.vistos.vacia();
      this.cerrados.vacia();
      this.previos.vacia();
      this.cubetas = [];
      this.parte = parte;
      if (parte && 'quita' in parte) this.cuantosAntes = this.cuenta(origen, parte.quita);
      for (const p of puntas) {
        this.marca[p] = 0;
        this.m.carga(this.estados.subarray(p * this.tam, (p + 1) * this.tam));
        if (parte && this.cumple()) this.marca[p] = CUMPLE;
        this.encola(p, this.coste[p]!);
      }
      total += this.explorados;
      this.explorados = 0;
      const metas = this.recorre(parte ? HAZ : 1, max);
      const gana = metas.find((n) => this.marca[n]! & GANA);
      if (gana !== undefined) {
        const r = this.reconstruye(gana);
        return { ...r, nodos: total + this.explorados };
      }
      if (!metas.length) {
        const estado = this.explorados >= max ? 'desconocido' : 'imposible';
        return { estado, pasos: [], jugadas: [], coste: 0, nodos: total + this.explorados };
      }
      puntas = metas;
    }
    return { estado: 'desconocido', pasos: [], jugadas: [], coste: 0, nodos: total };
  }

  /** Recorre todos los tableros posibles para saber lo fácil que es quedarse atascado. */
  explora(inicial: Uint8Array, max: number): Exploracion {
    this.reinicia();
    this.mete(inicial, 0, -1, MUERTO, 0, 0);
    const de: number[] = [];
    const a: number[] = [];
    for (let nodo = 0; nodo < this.nodos; nodo++) {
      if (this.marca[nodo]! & GANA) continue;
      this.expande(nodo, false, (hijo) => {
        de.push(nodo);
        a.push(hijo);
      });
      if (this.nodos > max) return { completa: false, nodos: this.nodos, salvables: 0 };
    }
    // Hacia atrás desde las victorias.
    const n = this.nodos;
    const primera = new Int32Array(n).fill(-1);
    const sig = new Int32Array(a.length);
    for (let e = 0; e < a.length; e++) {
      sig[e] = primera[a[e]!]!;
      primera[a[e]!] = e;
    }
    const bien = new Uint8Array(n);
    const pila: number[] = [];
    for (let i = 0; i < n; i++) if (this.marca[i]! & GANA) { bien[i] = 1; pila.push(i); }
    let cuantos = pila.length;
    while (pila.length) {
      const i = pila.pop()!;
      for (let e = primera[i]!; e >= 0; e = sig[e]!) {
        const p = de[e]!;
        if (!bien[p]) { bien[p] = 1; cuantos++; pila.push(p); }
      }
    }
    return { completa: true, nodos: n, salvables: Math.floor((100 * cuantos) / n) };
  }

  // ------------------------------------------------------------------

  private reinicia(): void {
    this.nodos = 0;
    this.explorados = 0;
    this.vistos.vacia();
    this.cerrados.vacia();
    this.previos.vacia();
    this.cubetas = [];
    this.parte = null;
    this.tope = Infinity;
  }

  /** Dijkstra desde lo que haya en la cola. Devuelve hasta `cuantas` metas (o una sola si gana). */
  private recorre(cuantas: number, max: number): number[] {
    const metas: number[] = [];
    for (let g = 0; g < this.cubetas.length && g < this.tope; g++) {
      const cubeta = this.cubetas[g];
      if (!cubeta) continue;
      for (let k = 0; k < cubeta.length; k++) {
        const nodo = cubeta[k]!;
        const marca = this.marca[nodo]!;
        if (this.coste[nodo] !== g || marca & HECHO) continue;
        this.marca[nodo] = marca | HECHO;
        if (marca & GANA) return [nodo];
        if (marca & CUMPLE) {
          metas.push(nodo);
          if (metas.length >= cuantas) return metas;
          continue;
        }
        this.expande(nodo, true, null);
        if (this.explorados >= max) return metas;
      }
      this.cubetas[g] = [];
    }
    return metas;
  }

  private cuenta(estado: Uint8Array, tipo: number): number {
    const n = this.m.n;
    let c = 0;
    for (let i = 0; i < n; i++) if (estado[i] === tipo && estado[n + i] !== MUERTO) c++;
    return c;
  }

  /** ¿Se cumple la parte actual en el tablero que tiene cargado el motor? */
  private cumple(): boolean {
    const { m, parte } = this;
    if (!parte) return false;
    if ('quita' in parte) return this.cuenta(m.estado, parte.quita) < this.cuantosAntes;
    const [s, o] = parte.regla;
    const activa = esPropiedad(o) ? ((m.props[s]! >> (o - TXT_PROP)) & 1) === 1 : m.transforma[s] === o - 32;
    return activa === parte.activa;
  }

  private expande(nodo: number, agrupa: boolean, avisa: ((hijo: number) => void) | null): void {
    const { m, tam, base, suelo, dist, cola, quien } = this;
    const { n, tipo, pos, celdas, vecino } = m;
    const o = nodo * tam;
    for (let i = 0; i < tam; i++) base[i] = this.estados[o + i]!;
    m.carga(base);
    const firma = m.firma;
    const g = this.coste[nodo]!;
    const dirPrevia = this.padre[nodo]! >= 0 ? this.dir[nodo]! : -1;

    let tu = -1;
    let cuantos = 0;
    for (let i = 0; i < n; i++) {
      if (pos[i] !== MUERTO && m.bits[tipo[i]!]! & B_TU) {
        tu = i;
        cuantos++;
      }
    }
    if (cuantos === 0) return;

    m.guardaReglas();
    const prueba = (desde: number, dir: Dir, coste: number): void => {
      m.estado.set(base);
      if (m.firma !== firma) m.recuperaReglas();
      if (desde === MUERTO) {
        if (!m.paso(dir)) return;
      } else {
        pos[tu] = desde;
        if (!m.pasoDe(tu, dir)) return;
      }
      const gana = (m.sucesos & S_GANA) !== 0;
      if (!gana && m.sucesos & ~S_SIN_RIESGO && !m.hayTu()) return; // sin nadie a quien mover: callejón sin salida
      const hijo = this.mete(m.estado, coste, nodo, desde, dir, gana ? GANA : this.cumple() ? CUMPLE : 0);
      if (avisa) avisa(hijo);
    };

    // Con varios TÚ, o si TÚ hace algo especial, cada paso puede cambiar cosas: se va de uno en uno.
    if (cuantos > 1 || m.hayTransforma || m.props[tipo[tu]!]! & SOLO_TU) {
      this.explorados++;
      for (const d of DIRS) prueba(MUERTO, d, g + 1 + (d === dirPrevia ? 0 : TANDA));
      return;
    }

    const inicio = pos[tu]!;
    const tipoTu = tipo[tu]! * 256;
    pos[tu] = MUERTO;
    m.llenaRejilla();
    suelo.set(m.rejilla);

    // Hasta dónde se llega andando.
    dist.fill(-1);
    dist[inicio] = 0;
    cola[0] = inicio;
    let fin = 1;
    let primera = inicio;
    for (let k = 0; k < fin; k++) {
      const c = cola[k]!;
      for (let dd = 0; dd < 4; dd++) {
        const v = vecino[dd * celdas + c]!;
        if (v === MUERTO || suelo[v] !== 0 || dist[v]! >= 0) continue;
        dist[v] = dist[c]! + 1;
        cola[fin++] = v;
        if (v < primera) primera = v;
      }
    }

    // Huella de todo menos TÚ, y qué objeto hay en cada casilla (-2 si hay varios).
    let ha = 0;
    let hb = 0;
    quien.fill(-1);
    for (let i = 0; i < n; i++) {
      const p = pos[i]!;
      if (p === MUERTO) continue;
      const z = tipo[i]! * 256 + p;
      ha = (ha + Z1[z]!) | 0;
      hb = (hb + Z2[z]!) | 0;
      quien[p] = quien[p] === -1 ? i : -2;
    }
    if (agrupa) {
      // Mismas cosas en el mismo sitio y TÚ en la misma zona: ya está explorado.
      const a = (ha + Z1[primera]!) | 0;
      const b = (hb + Z2[primera]!) | 0;
      if (this.cerrados.busca(a, b) >= 0) return;
      this.cerrados.mete(a, b, nodo);
    }
    this.explorados++;

    const tipos = base; // los n primeros bytes son los tipos
    for (let k = 0; k < fin; k++) {
      const c = cola[k]!;
      for (const dd of DIRS) {
        const lado = dd * celdas;
        const v = vecino[lado + c]!;
        if (v === MUERTO || suelo[v] === 0 || suelo[v]! & (B_DURO | B_PUERTA)) continue;
        const pasos = dist[c]! + 1;
        const coste = g + pasos + (pasos === 1 && dd === dirPrevia ? 0 : TANDA);

        if (agrupa) {
          // Antes de calcular nada: ¿dónde quedarían las cosas? Si ese tablero ya se ha visto, fuera.
          let a = (ha + Z1[tipoTu + v]!) | 0;
          let b = (hb + Z2[tipoTu + v]!) | 0;
          let x = v;
          let claro = true;
          while (suelo[x]! & B_EMPUJA) {
            const i = quien[x]!;
            const y = vecino[lado + x]!;
            if (y === MUERTO) { x = MUERTO; break; }
            if (i < 0) { claro = false; break; }
            const t = tipos[i]! * 256;
            a = (a + Z1[t + y]! - Z1[t + x]!) | 0;
            b = (b + Z2[t + y]! - Z2[t + x]!) | 0;
            x = y;
          }
          if (x === MUERTO || (claro && suelo[x]! & B_DURO)) continue; // no se puede empujar
          if (claro && !this.previos.mejora(a, b, coste)) continue;
        }
        prueba(c, dd, coste);
      }
    }
  }

  private mete(estado: Uint8Array, coste: number, padre: number, desde: number, dir: number, marca: number): number {
    const n = this.m.n;
    let a = 0;
    let b = 0;
    for (let i = 0; i < n; i++) {
      const p = estado[n + i]!;
      if (p === MUERTO) continue;
      const z = estado[i]! * 256 + p;
      a = (a + Z1[z]!) | 0;
      b = (b + Z2[z]!) | 0;
    }
    if (marca & GANA) b ^= 0x55555555;

    let nodo = this.vistos.busca(a, b);
    if (nodo >= 0) {
      if (coste >= this.coste[nodo]!) return nodo;
      this.estados.set(estado, nodo * this.tam); // el mismo tablero, quizá con las rocas en otro orden
    } else {
      nodo = this.nodos++;
      if (nodo === this.cabida) this.crece();
      this.estados.set(estado, nodo * this.tam);
      this.marca[nodo] = marca;
      this.vistos.mete(a, b, nodo);
    }
    this.coste[nodo] = coste;
    this.padre[nodo] = padre;
    this.desde[nodo] = desde;
    this.dir[nodo] = dir;
    this.encola(nodo, coste);
    return nodo;
  }

  private encola(nodo: number, coste: number): void {
    (this.cubetas[coste] ??= []).push(nodo);
  }

  private crece(): void {
    const doble = this.cabida * 2;
    const copia = <T extends Int32Array | Uint8Array>(vieja: T, nueva: T): T => {
      nueva.set(vieja as never);
      return nueva;
    };
    this.estados = copia(this.estados, new Uint8Array(doble * this.tam));
    this.coste = copia(this.coste, new Int32Array(doble));
    this.padre = copia(this.padre, new Int32Array(doble));
    this.desde = copia(this.desde, new Uint8Array(doble));
    this.dir = copia(this.dir, new Uint8Array(doble));
    this.marca = copia(this.marca, new Uint8Array(doble));
    this.cabida = doble;
  }

  private reconstruye(final: number): Resultado {
    const { m, tam } = this;
    m.soloMueve(null);
    const pasos: Dir[] = [];
    const jugadas: Jugada[] = [];
    for (let nodo = final; this.padre[nodo]! >= 0; nodo = this.padre[nodo]!) {
      const dir = this.dir[nodo] as Dir;
      const desde = this.desde[nodo]!;
      const p = this.padre[nodo]!;
      m.carga(this.estados.subarray(p * tam, (p + 1) * tam));
      const paseo: Dir[] = [dir];
      if (desde !== MUERTO) paseo.unshift(...camino(m, desde));
      pasos.unshift(...paseo);
      jugadas.unshift({ desde: desde === MUERTO ? posTu(m) : desde, dir });
    }
    return { estado: 'resuelto', pasos, jugadas, coste: this.coste[final]!, nodos: this.explorados };
  }
}

function posTu(m: Motor): number {
  for (let i = 0; i < m.n; i++) if (m.pos[i] !== MUERTO && m.bits[m.tipo[i]!]! & B_TU) return m.pos[i]!;
  return MUERTO;
}

/** Pasos para que TÚ llegue a esa casilla pisando solo suelo libre. */
export function camino(m: Motor, hasta: number): Dir[] {
  const inicio = posTu(m);
  if (inicio === hasta || inicio === MUERTO) return [];
  m.llenaRejilla();
  const viene = new Int8Array(m.celdas).fill(-1);
  viene[inicio] = 4;
  const cola = [inicio];
  for (let k = 0; k < cola.length; k++) {
    const c = cola[k]!;
    for (const d of DIRS) {
      const v = m.vecino[d * m.celdas + c]!;
      if (v === MUERTO || viene[v]! >= 0 || m.rejilla[v] !== 0) continue;
      viene[v] = d;
      if (v === hasta) {
        const pasos: Dir[] = [];
        for (let x = v; x !== inicio; ) {
          const dd = viene[x] as Dir;
          pasos.unshift(dd);
          x = m.vecino[((dd + 2) % 4) * m.celdas + x]!;
        }
        return pasos;
      }
      cola.push(v);
    }
  }
  throw new Error('No hay camino'); // no puede pasar: el resolutor ya ha llegado hasta ahí
}
