// El "tablero en obras": utilidades para ir colocando habitaciones, frases y objetos.
// Si algo no cabe se lanza NoCabe y el generador prueba con otro intento.

import { Azar } from '../azar.ts';
import type { Dir } from '../motor.ts';
import { TXT_ES, TXT_Y, esPalabra, palabraDe } from '../palabras.ts';
import type { Tema } from '../temas.ts';

export class NoCabe extends Error {}
export const exige = (condicion: unknown): void => {
  if (!condicion) throw new NoCabe();
};

const VACIA = -1;

export interface Recinto {
  dentro: number[];
  borde: number[];
  /** Casillas del borde por las que se puede entrar en línea recta, y en qué sentido. */
  pasos: { c: number; dir: Dir }[];
}

export class Obra {
  readonly w: number;
  readonly h: number;
  readonly az: Azar;
  readonly tema: Tema;
  readonly casilla: Int16Array;
  /** Casillas que ninguna otra pieza debe ocupar (para no tapar el paso). */
  readonly reservada: Uint8Array;
  /** Reglas que deben estar escritas al empezar, como "sujeto,objeto". */
  readonly reglas: string[] = [];
  /** Casillas que nunca se van a mover: muros con regla fija y frases contra el borde. */
  readonly dura: Uint8Array;
  /** Frases de las esquinas, para apilar otras debajo o encima como en un cartel. */
  private readonly carteles: { x: number; y: number; dy: number; filas: number }[] = [];

  constructor(w: number, h: number, az: Azar, tema: Tema) {
    this.w = w;
    this.h = h;
    this.az = az;
    this.tema = tema;
    this.casilla = new Int16Array(w * h).fill(VACIA);
    this.reservada = new Uint8Array(w * h);
    this.dura = new Uint8Array(w * h);
  }

  x(c: number): number { return c % this.w; }
  y(c: number): number { return (c / this.w) | 0; }
  en(x: number, y: number): number { return y * this.w + x; }
  hay(x: number, y: number): boolean { return x >= 0 && y >= 0 && x < this.w && y < this.h; }

  /** Casilla que está `n` pasos más allá en ese sentido, o -1 si se sale. */
  hacia(c: number, dir: Dir, n = 1): number {
    const x = this.x(c) + (dir === 0 ? n : dir === 2 ? -n : 0);
    const y = this.y(c) + (dir === 1 ? n : dir === 3 ? -n : 0);
    return this.hay(x, y) ? this.en(x, y) : -1;
  }

  vacia(c: number): boolean { return c >= 0 && this.casilla[c] === VACIA; }
  libre(c: number): boolean { return this.vacia(c) && !this.reservada[c]; }

  pon(c: number, tipo: number): void {
    exige(this.vacia(c));
    this.casilla[c] = tipo;
  }

  reserva(...celdas: number[]): void {
    for (const c of celdas) if (c >= 0) this.reservada[c] = 1;
  }

  /** Casillas a las que se llega andando desde `c` sin tocar ningún objeto. */
  zona(c: number): number[] {
    const vista = new Uint8Array(this.w * this.h);
    vista[c] = 1;
    const cola = [c];
    for (let k = 0; k < cola.length; k++) {
      for (const d of [0, 1, 2, 3] as const) {
        const v = this.hacia(cola[k]!, d);
        if (v >= 0 && !vista[v] && this.vacia(v)) {
          vista[v] = 1;
          cola.push(v);
        }
      }
    }
    return cola;
  }

  // ------------------------------------------------------------------ habitaciones

  /** Marca el interior de un rectángulo y el borde que lo separa del resto. */
  private recinto(x0: number, y0: number, a: number, b: number): Recinto {
    const dentro: number[] = [];
    const borde: number[] = [];
    for (let y = y0 - 1; y <= y0 + b; y++) {
      for (let x = x0 - 1; x <= x0 + a; x++) {
        if (!this.hay(x, y)) continue;
        const interior = x >= x0 && x < x0 + a && y >= y0 && y < y0 + b;
        (interior ? dentro : borde).push(this.en(x, y));
      }
    }
    for (const c of [...dentro, ...borde]) exige(this.libre(c));
    const interior = new Set(dentro);
    const muro = new Set(borde);
    const pasos: Recinto['pasos'] = [];
    for (const c of borde) {
      for (const dir of [0, 1, 2, 3] as const) {
        const entra = this.hacia(c, dir);
        const viene = this.hacia(c, ((dir + 2) % 4) as Dir);
        if (interior.has(entra) && viene >= 0 && !muro.has(viene) && !interior.has(viene)) pasos.push({ c, dir });
      }
    }
    exige(pasos.length > 0);
    return { dentro, borde, pasos };
  }

  /** Una habitación de a × b casillas en una esquina, pegada a un lado o suelta en medio. */
  habitacion(sitio: 'esquina' | 'lado' | 'centro', a: number, b: number): Recinto {
    const { w, h, az } = this;
    if (sitio === 'esquina') {
      return this.recinto(az.porciento(50) ? 0 : w - a, az.porciento(50) ? 0 : h - b, a, b);
    }
    if (sitio === 'lado') {
      switch (az.hasta(4)) {
        case 0: return this.recinto(0, az.entre(1, h - b - 1), a, b);
        case 1: return this.recinto(w - a, az.entre(1, h - b - 1), a, b);
        case 2: return this.recinto(az.entre(1, w - a - 1), 0, a, b);
        default: return this.recinto(az.entre(1, w - a - 1), h - b, a, b);
      }
    }
    exige(w - a >= 4 && h - b >= 4);
    return this.recinto(az.entre(2, w - a - 2), az.entre(2, h - b - 2), a, b);
  }

  /** Dos cercos, uno dentro de otro, en una esquina. Devuelve el de fuera y el de dentro. */
  muralla(a: number, b: number): [Recinto, Recinto] {
    const { w, h, az } = this;
    const der = az.porciento(50);
    const baj = az.porciento(50);
    const x = (n: number) => (der ? w - a - n : 0);
    const y = (n: number) => (baj ? h - b - n : 0);
    return [this.recinto(x(1), y(1), a + 1, b + 1), this.recinto(x(0), y(0), a, b)];
  }

  /** Parte el tablero en dos con una línea; el interior es la franja pequeña, de `fondo` casillas. */
  tabique(fondo: number): Recinto {
    const { w, h, az } = this;
    switch (az.hasta(4)) {
      case 0: return this.recinto(0, 0, fondo, h);
      case 1: return this.recinto(w - fondo, 0, fondo, h);
      case 2: return this.recinto(0, 0, w, fondo);
      default: return this.recinto(0, h - fondo, w, fondo);
    }
  }

  // ------------------------------------------------------------------ frases

  private apunta(tipos: number[]): void {
    // Solo frases simples (A ES B) y con Y en el lado derecho.
    if (tipos.length < 3 || tipos[1] !== TXT_ES) return;
    for (let i = 2; i < tipos.length; i++) {
      if (tipos[i] !== TXT_Y) this.reglas.push(`${tipos[0]! - 32},${tipos[i]}`);
    }
  }

  /**
   * Escribe frases donde no se pueden romper: contra el borde del tablero, con un extremo apoyado en
   * una esquina o en un muro. A veces repartidas, a veces apiladas como un cartel.
   */
  frasesFijas(frases: number[][]): void {
    const cartel = this.az.porciento(45);
    for (const f of frases) this.fraseFija(f, cartel);
  }

  private fraseFija(tipos: number[], apilar: boolean): void {
    const { w, h, az } = this;
    const n = tipos.length;
    const sueltas: number[][] = [];
    const apiladas: { celdas: number[]; cartel: { filas: number } }[] = [];

    for (const cartel of this.carteles) {
      if (cartel.filas >= 3) continue;
      const y = cartel.y + cartel.dy * cartel.filas;
      if (y < 0 || y >= h) continue;
      const celdas = tipos.map((_, i) => this.en(cartel.x === 0 ? i : w - n + i, y));
      if (celdas.every((c) => this.libre(c))) apiladas.push({ celdas, cartel });
    }

    const firme = (c: number): boolean => c < 0 || this.dura[c] === 1;
    for (const dir of [0, 1] as const) {
      const largo = dir === 0 ? w : h;
      const fondo = dir === 0 ? h - 1 : w - 1;
      for (const k of [0, fondo]) {
        for (let i = 0; i + n <= largo; i++) {
          const celdas = tipos.map((_, j) => (dir === 0 ? this.en(i + j, k) : this.en(k, i + j)));
          if (!celdas.every((c) => this.libre(c) && !this.tocaPalabra(c, celdas))) continue;
          const atras = this.hacia(celdas[0]!, (dir + 2) as Dir);
          const delante = this.hacia(celdas[n - 1]!, dir);
          if (firme(atras) || firme(delante)) sueltas.push(celdas);
        }
      }
    }

    exige(sueltas.length + apiladas.length > 0);
    let celdas: number[];
    if (apiladas.length && (apilar || !sueltas.length)) {
      const e = az.uno(apiladas);
      e.cartel.filas++;
      celdas = e.celdas;
    } else {
      // Con cartel se empieza por una esquina en horizontal, que es donde se puede apilar.
      const esquinas = sueltas.filter((c) => c[1] === c[0]! + 1 && (this.x(c[0]!) === 0 || this.x(c[n - 1]!) === w - 1));
      celdas = az.uno(apilar && esquinas.length ? esquinas : sueltas);
      if (celdas[1] === celdas[0]! + 1) {
        const y = this.y(celdas[0]!);
        const x = this.x(celdas[0]!) === 0 ? 0 : this.x(celdas[n - 1]!) === w - 1 ? w - 1 : -1;
        if (x >= 0) this.carteles.push({ x, y, dy: y === 0 ? 1 : -1, filas: 1 });
      }
    }
    celdas.forEach((c, i) => {
      this.pon(c, tipos[i]!);
      this.dura[c] = 1;
    });
    this.apunta(tipos);
  }

  /** Huecos de `n` casillas seguidas dentro de una zona, en horizontal o en vertical. */
  private huecos(zona: Set<number>, n: number): { celdas: number[]; dir: Dir }[] {
    const lista: { celdas: number[]; dir: Dir }[] = [];
    for (const c of zona) {
      for (const dir of [0, 1] as const) {
        const celdas: number[] = [];
        for (let i = 0; i < n; i++) celdas.push(this.hacia(c, dir, i));
        if (celdas.every((q) => q >= 0 && zona.has(q) && this.libre(q))) lista.push({ celdas, dir });
      }
    }
    return lista;
  }

  /** ¿Toca esta casilla alguna palabra que no sea de su propia frase? */
  private tocaPalabra(c: number, propias: number[]): boolean {
    for (const d of [0, 1, 2, 3] as const) {
      const v = this.hacia(c, d);
      if (v >= 0 && !propias.includes(v) && this.casilla[v]! >= 0 && esPalabra(this.casilla[v]!)) return true;
    }
    return false;
  }

  /** Escribe una frase suelta en medio de una zona, con sitio para empujarla. */
  fraseSuelta(zona: number[], tipos: number[]): { celdas: number[]; dir: Dir } {
    const dentro = new Set(zona);
    const buenos = this.huecos(dentro, tipos.length).filter(({ celdas, dir }) => {
      if (celdas.some((c) => this.tocaPalabra(c, celdas))) return false;
      const lado = ((dir + 1) % 4) as Dir;
      const otro = ((dir + 3) % 4) as Dir;
      // Alguna palabra tiene que tener suelo a los dos lados, para poder empujarla.
      return celdas.some((c) => dentro.has(this.hacia(c, lado)) && dentro.has(this.hacia(c, otro)));
    });
    exige(buenos.length > 0);
    const hueco = this.az.uno(buenos);
    hueco.celdas.forEach((c, i) => this.pon(c, tipos[i]!));
    this.apunta(tipos);
    return hueco;
  }

  /**
   * Escribe una frase a la que le falta una palabra, y deja esa palabra cerca.
   * `lejos` = 0: basta con empujar recto. Si es mayor, la palabra queda descolocada.
   */
  fraseRota(zona: number[], tipos: number[], lejos: number, encierra: number[] = []): void {
    const { az } = this;
    const dentro = new Set(zona);
    const cual = az.hasta(tipos.length);
    if (encierra.length) {
      // La palabra que falta está en otra habitación: solo se deja preparado el hueco.
      for (const { celdas } of az.baraja(this.huecos(dentro, tipos.length))) {
        if (celdas.some((c) => this.tocaPalabra(c, celdas))) continue;
        celdas.forEach((c, i) => { if (i !== cual) this.pon(c, tipos[i]!); });
        this.reserva(celdas[cual]!);
        this.pon(this.hueco(encierra), tipos[cual]!);
        return;
      }
      throw new NoCabe();
    }
    const huecos = az.baraja(this.huecos(dentro, tipos.length));
    for (const { celdas, dir } of huecos.slice(0, 24)) {
      if (celdas.some((c) => this.tocaPalabra(c, celdas))) continue;
      const sitio = celdas[cual]!;
      const salidas: Dir[] = [((dir + 1) % 4) as Dir, ((dir + 3) % 4) as Dir];
      if (cual === 0) salidas.push(((dir + 2) % 4) as Dir);
      if (cual === tipos.length - 1) salidas.push(dir);
      for (const s of az.baraja(salidas)) {
        const d = az.entre(1, 2 + (lejos > 0 ? 1 : 0));
        let suelta = this.hacia(sitio, s, d);
        if (lejos > 0 && suelta >= 0) {
          suelta = this.hacia(suelta, ((s + (az.porciento(50) ? 1 : 3)) % 4) as Dir, az.entre(1, lejos));
        }
        const detras = suelta >= 0 ? this.hacia(suelta, s) : -1;
        const camino: number[] = [];
        if (lejos === 0) for (let i = 1; i < d; i++) camino.push(this.hacia(sitio, s, i));
        const ok = [suelta, detras, ...camino].every((c) => c >= 0 && dentro.has(c) && this.libre(c) && !celdas.includes(c));
        if (!ok || this.tocaPalabra(suelta, celdas)) continue;
        celdas.forEach((c, i) => { if (i !== cual) this.pon(c, tipos[i]!); });
        this.pon(suelta, tipos[cual]!);
        this.reserva(sitio, detras, ...camino);
        return;
      }
    }
    throw new NoCabe();
  }

  /**
   * Deja una palabra lista para meterse en la frase ocupando el puesto `cual` y echando a la que está.
   */
  relevo(zona: number[], frase: { celdas: number[]; dir: Dir }, cual: number, palabra: number, lejos: number): void {
    const { az } = this;
    const dentro = new Set(zona);
    const sitio = frase.celdas[cual]!;
    for (const s of az.baraja<Dir>([((frase.dir + 1) % 4) as Dir, ((frase.dir + 3) % 4) as Dir])) {
      const alOtroLado = this.hacia(sitio, ((s + 2) % 4) as Dir);
      const d = az.entre(1, 2);
      let suelta = this.hacia(sitio, s, d);
      if (lejos > 0 && suelta >= 0) {
        suelta = this.hacia(suelta, ((s + (az.porciento(50) ? 1 : 3)) % 4) as Dir, az.entre(0, lejos));
      }
      const detras = suelta >= 0 ? this.hacia(suelta, s) : -1;
      const huecos = [suelta, detras, alOtroLado];
      if (d === 2) huecos.push(this.hacia(sitio, s, 1));
      if (!huecos.every((c) => c >= 0 && dentro.has(c) && this.libre(c))) continue;
      this.pon(suelta, palabra);
      this.reserva(detras, alOtroLado);
      return;
    }
    throw new NoCabe();
  }

  // ------------------------------------------------------------------ objetos sueltos

  /** Una casilla libre de la zona que cumpla la condición. */
  hueco(zona: number[], condicion: (c: number) => boolean = () => true): number {
    const validas = zona.filter((c) => this.libre(c) && condicion(c));
    exige(validas.length > 0);
    return this.az.uno(validas);
  }

  /** Verdadero si se puede empujar algo que esté ahí en al menos un eje. */
  empujable(c: number): boolean {
    const libre = (d: Dir) => { const v = this.hacia(c, d); return v >= 0 && this.vacia(v); };
    return (libre(0) && libre(2)) || (libre(1) && libre(3));
  }

  /** Pasos andando entre dos casillas, o -1 si no hay camino. */
  distancia(de: number, a: number): number {
    const dist = new Int16Array(this.w * this.h).fill(-1);
    dist[de] = 0;
    const cola = [de];
    for (let k = 0; k < cola.length; k++) {
      const c = cola[k]!;
      if (c === a) return dist[c]!;
      for (const d of [0, 1, 2, 3] as const) {
        const v = this.hacia(c, d);
        if (v >= 0 && dist[v]! < 0 && (v === a || this.vacia(v))) {
          dist[v] = dist[c]! + 1;
          cola.push(v);
        }
      }
    }
    return -1;
  }

  /**
   * Obstáculos decorativos. Van de dos en dos simétricos cuando se puede, para que el tablero
   * parezca pensado por alguien, y nunca parten la zona en dos.
   */
  estorbos(zona: number[], tipo: number, cuantos: number): void {
    const { az, w, h } = this;
    const espejo = az.hasta(3); // 0 izquierda-derecha, 1 arriba-abajo, 2 giro de media vuelta
    let quedan = cuantos;
    for (let intento = 0; intento < 30 && quedan > 0; intento++) {
      const libres = zona.filter((c) => this.libre(c));
      if (libres.length < 12) return;
      const c = az.uno(libres);
      const x = this.x(c);
      const y = this.y(c);
      const e = espejo === 0 ? this.en(w - 1 - x, y) : espejo === 1 ? this.en(x, h - 1 - y) : this.en(w - 1 - x, h - 1 - y);
      const nuevas = e !== c && quedan > 1 && this.libre(e) && zona.includes(e) ? [c, e] : [c];
      for (const q of nuevas) this.casilla[q] = tipo;
      const resto = libres.filter((q) => !nuevas.includes(q));
      if (this.zona(resto[0]!).length < zona.filter((q) => this.vacia(q)).length) {
        for (const q of nuevas) this.casilla[q] = VACIA;
        continue;
      }
      quedan -= nuevas.length;
    }
  }

  /** ¿Está ya esa palabra en el tablero? */
  tienePalabra(cosa: number): boolean {
    return this.casilla.includes(palabraDe(cosa));
  }
}
