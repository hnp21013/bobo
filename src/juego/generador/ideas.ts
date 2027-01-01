// Qué hay que descubrir para ganar un nivel. Con el mapa completo del explorador se puede demostrar
// que una idea es imprescindible: se quita del mapa todo lo que la usa y, si ya no se llega a la
// victoria, es que sin ella no se gana.
//
// No todas las ideas valen lo mismo. Completar "LA BANDERA ES META" es lo que se le ocurre a
// cualquiera; convertirse en el muro, o tirar una palabra al agua para hacer un puente, no.

import {
  J_ABRE, J_HUNDE, J_HUNDE_PALABRA, J_PIERDE, J_TRANSFORMA, VICTORIA, type Explorador,
} from '../explorador.ts';
import type { Motor } from '../motor.ts';
import { COSA, PROP, TXT_NOMBRE, TXT_PROP } from '../palabras.ts';
import { Resolutor, type Jugada } from '../resolutor.ts';

/** Papel de cada cosa, para que la misma idea con otro decorado sea la misma idea. */
export type Papel = 'bobo' | 'otro' | 'muro' | 'roca' | 'agua' | 'malo' | 'premio' | 'llave' | 'puerta' | 'flor';

export function papelDe(cosa: number): Papel {
  if (cosa === COSA.BOBO) return 'bobo';
  if (cosa <= COSA.ROBOT) return 'otro';
  if (cosa <= COSA.CACTUS || cosa === COSA.HIELO) return 'muro';
  if (cosa <= COSA.BOLA) return 'roca';
  if (cosa <= COSA.LAVA) return 'agua';
  if (cosa <= COSA.SETA) return 'malo';
  if (cosa <= COSA.LUNA) return 'premio';
  return cosa === COSA.LLAVE ? 'llave' : cosa === COSA.PUERTA ? 'puerta' : 'flor';
}

// Cuánto sorprende que haya que FORMAR cada regla.
const FORMAR: Record<number, Partial<Record<Papel, number>> & { resto: number }> = {
  [PROP.TU]: { bobo: 1, otro: 3, roca: 5, premio: 6, muro: 7, agua: 7, malo: 7, llave: 5, puerta: 6, flor: 5, resto: 5 },
  [PROP.META]: { premio: 1, bobo: 4, otro: 4, roca: 4, muro: 5, agua: 5, malo: 5, resto: 4 },
  [PROP.DURO]: { resto: 7 },
  [PROP.EMPUJA]: { roca: 1, llave: 2, muro: 3, malo: 3, premio: 3, flor: 3, puerta: 4, agua: 4, otro: 4, bobo: 6, resto: 3 },
  [PROP.HUNDE]: { agua: 4, resto: 6 },
  [PROP.MALO]: { resto: 7 },
  [PROP.ABRE]: { llave: 1, bobo: 5, resto: 4 },
  [PROP.CIERRA]: { puerta: 3, resto: 5 },
};
// Cuánto que haya que ROMPERLA porque estorba...
const ESTORBA: Record<number, number> = {
  [PROP.TU]: 2, [PROP.META]: 3, [PROP.DURO]: 1, [PROP.EMPUJA]: 4, [PROP.HUNDE]: 2, [PROP.MALO]: 1, [PROP.ABRE]: 3, [PROP.CIERRA]: 2,
};
// ...o porque hacen falta sus palabras, aunque la regla fuera de las buenas.
const SACRIFICIO: Record<number, number> = { [PROP.TU]: 0, [PROP.META]: 3, [PROP.EMPUJA]: 2, [PROP.ABRE]: 2 };

const NOMBRE_PROP = ['TÚ', 'META', 'DURO', 'EMPUJA', 'HUNDE', 'MALO', 'ABRE', 'CIERRA'];

export interface Idea {
  id: string;
  peso: number;
  /** La regla de que se trata (sujeto · 256 + objeto), o -1. */
  regla: number;
}

function ideaFormar(regla: number): Idea {
  const s = papelDe(regla >> 8);
  const objeto = regla & 255;
  if (objeto >= TXT_PROP) {
    const p = objeto - TXT_PROP;
    const t = FORMAR[p]!;
    return { id: `${s}=${NOMBRE_PROP[p]}`, peso: t[s] ?? t.resto, regla };
  }
  const o = papelDe(objeto - TXT_NOMBRE);
  // Transformarse: lo raro es cambiarse a uno mismo, o convertir algo en Bobo.
  const peso = s === 'bobo' ? 6 : o === 'bobo' ? 5 : o === 'flor' || o === 'premio' ? 2 : 4;
  return { id: `${s}>${o}`, peso, regla };
}

function ideaRomper(regla: number, estorba: boolean): Idea {
  const objeto = regla & 255;
  const s = papelDe(regla >> 8);
  if (objeto >= TXT_PROP) {
    const p = objeto - TXT_PROP;
    return { id: `${s}≠${NOMBRE_PROP[p]}`, peso: (estorba ? ESTORBA[p] : SACRIFICIO[p]) ?? 0, regla };
  }
  return { id: `${s}≯${papelDe(objeto - TXT_NOMBRE)}`, peso: estorba ? 2 : 0, regla };
}

export interface Ficha {
  ideas: Idea[];
  /** Lo que sorprenden, entre todas, las ideas imprescindibles. */
  ingenio: number;
  /** Reglas que se forman o se rompen de paso en la solución sin que hiciera falta: solo despistan. */
  ruido: number;
  /** Veces que hay que cambiar de pieza en la solución más sencilla. */
  cambios: number;
  /** De esas, cuántas son para volver a una pieza que ya se había movido. */
  vueltas: number;
  jugadas: Jugada[];
  /** Tableros distintos a los que se puede llegar. */
  nodos: number;
  /** Los que ha tenido que mirar el explorador, contando los repetidos: es lo que se compara con el máximo. */
  mirados: number;
  /** De cada cien, en cuántos aún se puede ganar. */
  salvables: number;
  /** Conjuntos de reglas distintos que se pueden llegar a formar: lo que da que pensar. */
  posibilidades: number;
  /** Metas y disfraces que se pueden formar, y que no llevan a nada. */
  tentaciones: number;
  /**
   * Cuántos empujones le costaría ganar a alguien que empujara sin mirar y empezara de nuevo al
   * cansarse, en potencias de dos: 10 son unos mil.
   */
  aCiegas: number;
  /** Lo enredado que es llevar a cabo la solución una vez que se ha entendido. */
  enredo: number;
  /**
   * La nota de dificultad. Es la media geométrica de ingenio y enredo, por dos: una idea genial que sale
   * con tres empujones no es difícil, y empujar mucho sin tener que pensar tampoco.
   */
  dureza: number;
  /** Si en la solución hay cosas que se transforman en cada paso, sin parar. Marea más que divierte. */
  parpadea: boolean;
}

/**
 * Logaritmo en base 2, aproximado con sumas y divisiones exactas. Math.log2 puede redondear distinto
 * en cada aparato, y entonces dos móviles podrían inventar niveles diferentes.
 */
function log2(x: number): number {
  const e = 31 - Math.clz32(x);
  return e + x / (1 << e) - 1;
}

export class Estudioso {
  private readonly res: Resolutor;
  private readonly ex: Explorador;
  private readonly marca: Int32Array;
  private vuelta = 0;
  private readonly cola: Int32Array;
  private readonly inversaIni: Int32Array;
  private readonly inversa: Int32Array;
  private distintos = 0;
  /** Si el último nivel no se pudo estudiar entero. */
  grande = false;
  private p0 = new Float64Array(0);
  private p1 = new Float64Array(0);

  /** Trabajo hecho hasta ahora, en tableros mirados. */
  get gastado(): number { return this.ex.gastado; }

  get resolutor(): Resolutor { return this.res; }

  constructor(max: number) {
    this.res = new Resolutor(max);
    this.ex = this.res.ex;
    this.marca = new Int32Array(max + 1);
    this.cola = new Int32Array(max + 1);
    this.inversaIni = new Int32Array(max + 2);
    this.inversa = new Int32Array(max * 12);
  }

  /** ¿Se puede ganar sin pasar por esos conjuntos de reglas ni hacer jugadas de esa clase? */
  private ganaSin(prohibido: Uint8Array | null, clase: number, aLaVez = 255): boolean {
    const { ex, marca, cola } = this;
    const v = ++this.vuelta;
    if (prohibido?.[ex.reglas[ex.inicio]!]) return true; // está desde el principio: no hay que descubrirlo
    marca[ex.inicio] = v;
    cola[0] = ex.inicio;
    let fin = 1;
    for (let k = 0; k < fin; k++) {
      const x = cola[k]!;
      const hasta = ex.primera[x + 1]!;
      for (let j = ex.primera[x]!; j < hasta; j++) {
        if (ex.que[j]! & clase) continue;
        const y = ex.hasta[j]!;
        if (y === VICTORIA) {
          if (prohibido?.[ex.tras[j]!]) continue;
          return true;
        }
        if (marca[y] === v || prohibido?.[ex.reglas[y]!] || ex.cuantos[y]! > aLaVez) continue;
        marca[y] = v;
        cola[fin++] = y;
      }
    }
    return false;
  }

  /** ¿Se puede ganar sin volver a tener esa regla después de haberla perdido? */
  private ganaSinVolver(r: number): boolean {
    const { ex, cola } = this;
    const { nodos } = ex;
    const vale = Uint8Array.from(ex.conjuntos, (c) => (c.includes(r) ? 1 : 0));
    // Fases: 0, aún no ha salido; 1, vale; 2, se ha perdido.
    const vista = new Uint8Array(nodos * 3);
    const cola3 = nodos * 3 <= cola.length ? cola : new Int32Array(nodos * 3);
    const f0 = vale[ex.reglas[ex.inicio]!]!;
    cola3[0] = ex.inicio * 3 + f0;
    vista[cola3[0]!] = 1;
    for (let k = 0, fin = 1; k < fin; k++) {
      const s = cola3[k]!;
      const x = Math.floor(s / 3);
      const fase = s - x * 3;
      for (let j = ex.primera[x]!; j < ex.primera[x + 1]!; j++) {
        const y = ex.hasta[j]!;
        const v = vale[y === VICTORIA ? ex.tras[j]! : ex.reglas[y]!]!;
        if (fase === 2 && v) continue;
        if (y === VICTORIA) return true;
        const t = y * 3 + (v ? 1 : fase === 0 ? 0 : 2);
        if (vista[t]) continue;
        vista[t] = 1;
        cola3[fin++] = t;
      }
    }
    return false;
  }

  /** Empujones que le costaría a alguien que empujara al azar y empezara de nuevo cada tanto, en potencias de dos. */
  private aCiegas(minimo: number): number {
    const { ex } = this;
    const { nodos } = ex;
    if (this.p0.length < nodos) {
      this.p0 = new Float64Array(nodos * 2);
      this.p1 = new Float64Array(nodos * 2);
    }
    let antes = this.p0.fill(0, 0, nodos);
    let ahora = this.p1;
    let mejor = Infinity;
    for (let k = 1; k <= 3 * minimo + 4; k++) {
      for (let x = 0; x < nodos; x++) {
        const a = ex.primera[x]!;
        const b = ex.primera[x + 1]!;
        let p = 0;
        for (let j = a; j < b; j++) { const y = ex.hasta[j]!; p += y === VICTORIA ? 1 : antes[y]!; }
        ahora[x] = b > a ? p / (b - a) : 0;
      }
      const cuesta = k / ahora[ex.inicio]!;
      if (cuesta < mejor) mejor = cuesta;
      else if (k > minimo + 3 && cuesta > mejor * 1.3) break;
      [antes, ahora] = [ahora, antes];
    }
    return log2(Math.min(2 ** 30, Math.max(1, Math.round(mejor))));
  }

  /** De cada cien tableros, en cuántos aún se puede ganar. */
  private salvables(): number {
    const { ex, marca, cola, inversaIni, inversa } = this;
    const { nodos, jugadas } = ex;
    inversaIni.fill(0, 0, nodos + 2);
    for (let j = 0; j < jugadas; j++) if (ex.hasta[j]! >= 0) inversaIni[ex.hasta[j]! + 2]!++;
    for (let i = 2; i <= nodos + 1; i++) inversaIni[i]! += inversaIni[i - 1]!;
    const v = ++this.vuelta;
    let fin = 0;
    this.distintos = 0;
    for (let x = 0; x < nodos; x++) {
      if (ex.igual[x] === x) this.distintos++;
      for (let j = ex.primera[x]!; j < ex.primera[x + 1]!; j++) {
        const y = ex.hasta[j]!;
        if (y >= 0) inversa[inversaIni[y + 1]!++] = x;
        else if (marca[x] !== v) { marca[x] = v; cola[fin++] = x; }
      }
    }
    for (let k = 0; k < fin; k++) {
      const y = cola[k]!;
      for (let e = inversaIni[y]!; e < inversaIni[y + 1]!; e++) {
        const x = inversa[e]!;
        if (marca[x] !== v) { marca[x] = v; cola[fin++] = x; }
      }
    }
    return Math.round((100 * fin) / this.distintos);
  }

  /**
   * Estudia un nivel. Null si no se puede ganar o si es demasiado grande. `hay` dice qué cosas hay en
   * el tablero al empezar.
   */
  estudia(motor: Motor, inicial: Uint8Array, hay: ReadonlySet<number>, max = this.ex.max): Ficha | null {
    const { ex } = this;
    motor.ignora = motor.siempre = -1;
    this.grande = !ex.explora(motor, inicial, max);
    if (this.grande || !ex.gana) return null;
    const s = this.res.masSencilla(motor.n);
    if (!s) return null;
    const { conjuntos } = ex;
    const alPrincipio = new Set(conjuntos[ex.reglas[ex.inicio]!]!);

    // Solo pueden ser imprescindibles las ideas que salen en esta solución.
    const formadas = new Set<number>();
    const rotas = new Set<number>();
    let que = 0;
    let aLaVez = 0;
    let parpadea = false;
    let atropellos = 0; // jugadas que cambian demasiadas reglas de golpe
    const repetidas = new Set<number>();
    const perdidas = new Set<number>();
    let previas: readonly number[] = conjuntos[ex.reglas[ex.inicio]!]!;
    for (const j of s.aristas) {
      que |= ex.que[j]!;
      const y = ex.hasta[j]!;
      const reglas = conjuntos[y === VICTORIA ? ex.tras[j]! : ex.reglas[y]!]!;
      if (y !== VICTORIA) {
        aLaVez = Math.max(aLaVez, ex.cuantos[y]!);
        if (ex.inquieto[y]) parpadea = true;
      }
      for (const r of reglas) {
        if (!alPrincipio.has(r)) formadas.add(r);
        if (perdidas.has(r)) repetidas.add(r);
      }
      for (const r of alPrincipio) if (!reglas.includes(r)) rotas.add(r);
      let cambian = 0;
      for (const r of previas) if (!reglas.includes(r)) { perdidas.add(r); cambian++; }
      for (const r of reglas) if (!previas.includes(r)) cambian++;
      atropellos += Math.max(0, cambian - 2);
      previas = reglas;
    }
    const ideas: Idea[] = [];
    const candidatas = [...formadas].filter((r) => !this.ganaSin(Uint8Array.from(conjuntos, (c) => (c.includes(r) ? 1 : 0)), 0));
    const deRomper = [...rotas].filter((r) => !this.ganaSin(Uint8Array.from(conjuntos, (c) => (c.includes(r) ? 0 : 1)), 0));
    const suceso = (id: string, peso: number) => ideas.push({ id, peso, regla: -1 });
    if (que & J_HUNDE_PALABRA && !this.ganaSin(null, J_HUNDE_PALABRA)) suceso('hundir palabra', 4);
    if (que & J_HUNDE && !this.ganaSin(null, J_HUNDE)) suceso('hundir', 1);
    if (que & J_ABRE && !this.ganaSin(null, J_ABRE)) suceso('abrir', 1);
    if (que & J_PIERDE && !this.ganaSin(null, J_PIERDE)) suceso('sacrificarse', 6);
    if (que & J_TRANSFORMA && !this.ganaSin(null, J_TRANSFORMA)) suceso('transformar', 0);
    if (aLaVez > 1 && ex.cuantos[ex.inicio]! < 2 && !this.ganaSin(null, 0, 1)) suceso('ser varios', 2);
    if ([...repetidas].some((r) => !this.ganaSinVolver(r))) suceso('ida y vuelta', 4);

    const promesas = new Set<number>();
    for (const c of conjuntos) {
      for (const r of c) {
        const p = (r & 255) - TXT_PROP;
        if ((p === PROP.META || p === PROP.TU) && hay.has(r >> 8) && !formadas.has(r) && !alPrincipio.has(r)) promesas.add(r);
      }
    }
    const mirados = ex.nodos;
    const deSobra = Math.min(ex.max, 500 + 3 * mirados);
    const aCiegas = this.aCiegas(s.aristas.length);
    const salvables = this.salvables();
    const nodos = this.distintos;
    const posibilidades = conjuntos.length;

    // Que una regla salga siempre no quiere decir que haga falta: puede formarse de rebote. Solo es una
    // idea si, cuando esa regla no hace efecto, no se puede ganar. (Desde aquí el mapa ya no vale.)
    // Si al hacer la prueba el nivel crece tanto que no se acaba de recorrer, no se sabe: tampoco cuenta.
    let necesarias = 0;
    const seGana = () => !ex.explora(motor, inicial, deSobra, true) || ex.gana;
    for (const r of candidatas) {
      motor.ignora = r;
      if (seGana()) continue;
      necesarias++;
      ideas.push(ideaFormar(r));
    }
    motor.ignora = -1;
    // Romper una regla cuenta si estorbaba (con ella puesta para siempre no se gana) o si era de las buenas y
    // hay que deshacerla para aprovechar sus palabras. De las que no hacen nada, ni caso.
    for (const r of deRomper) {
      if (!hay.has(r >> 8)) continue;
      motor.siempre = r;
      const idea = ideaRomper(r, !seGana());
      if (idea.peso) ideas.push(idea);
    }
    motor.siempre = -1;
    ideas.sort((a, b) => b.peso - a.peso || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

    // Dar con varias ideas raras a la vez cuesta más que dar con cada una por su lado.
    const raras = ideas.filter((i) => i.peso >= 3).length;
    const ingenio = ideas.reduce((t, i) => t + i.peso, 0) + 2 * Math.max(0, raras - 1);
    const vueltas = s.cambios - s.piezas;
    const tentaciones = Math.min(4, promesas.size);
    const enredo = Math.round(0.8 * aCiegas + 0.6 * s.cambios + 0.8 * vueltas + log2(1 + posibilidades) + 0.02 * (100 - salvables) + 0.5 * tentaciones);
    return {
      ideas, ingenio, ruido: rotas.size - deRomper.length + formadas.size - necesarias + atropellos,
      cambios: s.cambios, vueltas, jugadas: s.jugadas, nodos, mirados, salvables, posibilidades, tentaciones,
      aCiegas: Math.round(10 * aCiegas) / 10, enredo, dureza: Math.round(2 * Math.sqrt(ingenio * enredo)), parpadea,
    };
  }
}
