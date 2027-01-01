// La forja: hace evolucionar tableros. Parte de unos hechos al azar, los retoca, y se queda con un
// retoque solo cuando sale algo que no tenía: otra combinación de ideas, otra dificultad, o lo mismo
// pero más limpio. Con unos miles de intentos, de tableros sin pies ni cabeza salen acertijos.

import type { Azar } from '../azar.ts';
import { esencia } from '../esencia.ts';
import { B_TU, MUERTO, Motor } from '../motor.ts';
import { COSA, esPalabra } from '../palabras.ts';
import { NADA, casillasCon, copia, estadoDe, gira, sinFila, type Boceto } from './boceto.ts';
import { Estudioso, type Ficha } from './ideas.ts';
import { pasosDe } from '../resolutor.ts';
import { inventa, retoca, type Huella, type Taller } from './talleres.ts';

/**
 * Tableros a los que se puede llegar, como mucho, en un nivel que salga en el juego. Todos los niveles se
 * estudian enteros, también en el móvil, y así una pista no tarda.
 */
export const MAX_TABLEROS = 9000;

/** Con más piezas sueltas que estas no se entiende nada. */
const MAX_PIEZAS = 22;
/** Palabras por cada cien casillas: tiene que quedar aire. Las que no se mueven molestan menos. */
const MAX_LETRA = 52;
const MAX_LETRA_SUELTA = 27;

/** Mira un tablero y dice qué tal es. */
export class Juez {
  private readonly estudioso: Estudioso;

  constructor(max: number) {
    this.estudioso = new Estudioso(max);
  }

  get grande(): boolean { return this.estudioso.grande; }

  /** Trabajo hecho hasta ahora, en tableros mirados. Sirve para ponerse un límite sin mirar el reloj. */
  get gastado(): number { return this.estudioso.gastado; }

  /** Cuántos pasos tiene la solución que darían las pistas. */
  pasos(b: Boceto): number {
    return this.estudioso.resolutor.resuelve(b.ancho, b.alto, estadoDe(b)).pasos.length;
  }

  /** ¿Se recorre entero mirando como mucho esos tableros? */
  cabe(b: Boceto, max: number): boolean {
    const e = esencia(b.ancho, b.alto, estadoDe(b));
    return this.estudioso.resolutor.ex.explora(e.motor, e.estado, max);
  }

  /** Null si no vale: no se puede ganar, se gana solo, es demasiado grande... */
  mira(b: Boceto, max?: number): Ficha | null {
    if (asienta(b) !== b) return null;
    if (!b.casilla.includes(COSA.BOBO)) return null; // el juego va de Bobo: que por lo menos esté
    let palabras = 0;
    for (const t of b.casilla) if (esPalabra(t)) palabras++;
    if (100 * palabras > MAX_LETRA * b.casilla.length) return null;
    const estado = estadoDe(b);
    const m = new Motor(b.ancho, b.alto, estado.length / 2);
    m.carga(estado);
    if (!m.hayTu() || m.haGanado()) return null;
    const e = esencia(b.ancho, b.alto, estado);
    if (e.quienes.length > MAX_PIEZAS) return null;
    const sueltas = e.quienes.filter((i) => esPalabra(estado[i]!)).length;
    if (100 * sueltas > MAX_LETRA_SUELTA * b.casilla.length) return null;
    return this.estudioso.estudia(e.motor, e.estado, new Set(b.casilla.filter((t) => t !== NADA && !esPalabra(t))), max);
  }
}

/**
 * Si al empezar ya hay escrita una regla como "el muro es roca", los muros se convertirían al dar el primer
 * paso, sin venir a cuento. Aquí se convierten antes. Null si no paran de cambiar.
 */
export function asienta(original: Boceto): Boceto | null {
  let b = original;
  for (let vez = 0; vez < 4; vez++) {
    const estado = estadoDe(b);
    const m = new Motor(b.ancho, b.alto, estado.length / 2);
    m.carga(estado);
    if (!m.hayTransforma || !b.casilla.some((t) => t !== NADA && !esPalabra(t) && m.transforma[t]! >= 0)) return b;
    b = copia(b);
    b.casilla.forEach((t, c) => { if (t !== NADA && !esPalabra(t) && m.transforma[t]! >= 0) b.casilla[c] = m.transforma[t]!; });
  }
  return null;
}

/** Lo recargado que está un tablero. Los muros apenas molestan. */
export function recargado(b: Boceto): number {
  let n = 0;
  for (const t of b.casilla) if (t !== NADA) n += t === COSA.MURO ? 0.15 : esPalabra(t) ? 1 : 0.8;
  return n;
}

/** Por dónde pasa y qué empuja la solución más sencilla. */
export function huellaDe(b: Boceto, ficha: Ficha): Huella {
  const estado = estadoDe(b);
  const n = estado.length / 2;
  const m = new Motor(b.ancho, b.alto, n);
  const pasos = pasosDe(m, estado, ficha.jugadas);
  m.carga(estado);
  const camino = new Set<number>();
  const piezas = new Set<number>();
  for (const p of pasos) {
    m.paso(p);
    for (let i = 0; i < n; i++) {
      const c = m.pos[i]!;
      if (c === MUERTO) continue;
      if (m.bits[m.tipo[i]!]! & B_TU) camino.add(c);
      else if (c !== estado[n + i]) piezas.add(estado[n + i]!);
    }
  }
  return { camino: [...camino], piezas: piezas.size ? [...piezas] : [...camino] };
}

/**
 * Quita de un tablero todo lo que sobra: cada pieza, y cada fila o columna, que se pueda quitar sin que
 * el nivel pierda ninguna idea ni se vuelva más fácil. Sin `aFondo` respeta los muros y el tamaño, que en un
 * nivel ya ordenado están puestos a propósito.
 */
export function pule(juez: Juez, original: Boceto, ficha: Ficha, aFondo = true): { b: Boceto; ficha: Ficha } {
  let b = original;
  const familia = familiaDe(ficha);
  // Siempre se compara con el original: comparando con el último, se iría ablandando poco a poco.
  const prueba = (otro: Boceto): boolean => {
    const f = juez.mira(otro);
    if (!f || familiaDe(f) !== familia || f.ingenio < ficha.ingenio || f.enredo < ficha.enredo - 1 || f.ruido > ficha.ruido) return false;
    b = otro;
    return true;
  };
  for (let cambia = true; cambia;) {
    cambia = false;
    for (const c of casillasCon(b, (t) => t !== NADA && t !== COSA.BOBO && (aFondo || (t !== COSA.MURO && t !== COSA.VALLA)))) {
      const otro = copia(b);
      otro.casilla[c] = NADA;
      if (prueba(otro)) cambia = true;
    }
    // Filas y, girando el tablero, columnas.
    for (let vez = 0; aFondo && vez < 2; vez++) {
      for (let y = b.alto - 1; y >= 0 && b.alto > 4; y--) {
        let lisa = true;
        for (let x = 0; x < b.ancho; x++) { const t = b.casilla[y * b.ancho + x]!; if (t !== NADA && t !== COSA.MURO) lisa = false; }
        if (lisa && prueba(sinFila(b, y))) cambia = true;
      }
      b = gira(b);
    }
  }
  return { b, ficha: juez.mira(b)! };
}

export interface Joya {
  b: Boceto;
  ficha: Ficha;
  huella: Huella;
  /** Lo limpio que es: entre dos con las mismas ideas y la misma dificultad, gana el que más tenga. */
  calidad: number;
  /** Veces que se ha retocado sin sacar nada. */
  gastada: number;
}

/** Las ideas que cuentan para decir que dos niveles van de lo mismo. */
export const familiaDe = (f: Ficha): string => f.ideas.filter((i) => i.peso >= 3).map((i) => i.id).join(' ');

export class Forja {
  readonly joyas: Joya[] = [];
  private readonly cajon = new Map<string, Joya>();
  private readonly az: Azar;
  private readonly taller: Taller;
  private readonly juez: Juez;
  private readonly max: number;

  constructor(az: Azar, taller: Taller, juez: Juez, max: number) {
    this.az = az;
    this.taller = taller;
    this.juez = juez;
    this.max = max;
  }

  /** Lo que promete una joya: sus ideas, sobre todo las que le gustan a este taller. */
  private interes({ ficha, gastada }: Joya): number {
    let v = 4 + ficha.ingenio;
    for (const i of ficha.ideas) if (this.taller.gustos.some((g) => i.id.includes(g))) v += i.peso;
    return (v * (4 + ficha.enredo)) / (4 + gastada);
  }

  /** Mete un tablero que ya se conoce, para partir de él. */
  siembra(b: Boceto): void {
    const ficha = this.juez.mira(b, this.max);
    if (ficha) this.guarda(b, ficha);
  }

  /** Un intento. */
  prueba(): void {
    const { az, joyas, taller } = this;
    let madre: Joya | null = null;
    if (joyas.length > 2 && !az.porciento(4)) {
      for (let k = 0; k < 5; k++) {
        const j = az.uno(joyas);
        if (!madre || this.interes(j) > this.interes(madre)) madre = j;
      }
      madre!.gastada++;
    }
    const b = madre ? retoca(az, taller, madre.b, madre.huella, az.uno(joyas).b) : inventa(az, taller);
    // Un retoque no suele cambiar mucho el tamaño: si se dispara, no merece la pena seguir.
    const ficha = this.juez.mira(b, madre ? Math.min(this.max, 400 + 4 * madre.ficha.nodos) : this.max);
    if (ficha) this.guarda(b, ficha);
  }

  private guarda(b: Boceto, ficha: Ficha): void {
    if (ficha.parpadea) return;
    const clave = `${ficha.ideas.map((i) => i.id).join(' ')}|${ficha.enredo >> 1}`;
    const calidad = -recargado(b) - 2 * ficha.ruido;
    const ya = this.cajon.get(clave);
    if (!ya) {
      const j: Joya = { b, ficha, huella: huellaDe(b, ficha), calidad, gastada: 0 };
      this.cajon.set(clave, j);
      this.joyas.push(j);
    } else if (calidad > ya.calidad) Object.assign(ya, { b, ficha, huella: huellaDe(b, ficha), calidad, gastada: 0 });
  }
}
