// Motor de reglas. No sabe nada de dibujos ni de pantallas: recibe un estado del tablero y un
// movimiento, y calcula el estado siguiente. Lo usan igual el juego, el generador y las pistas.
//
// Un estado son 2·n bytes: los n primeros son el tipo de cada objeto y los n siguientes su
// casilla (y · ancho + x), o MUERTO si ya no está en el tablero.
//
// Cada motor sirve para un solo nivel: la primera vez que carga un estado apunta qué objetos son
// palabras, y eso ya no cambia nunca (una roca puede volverse bandera, pero no palabra).

import {
  NUM_TIPOS, PROP, TXT_ES, TXT_NOMBRE, TXT_PROP, TXT_Y, esNombre, esPalabra, esPropiedad,
} from './palabras.ts';
import { Azar } from './azar.ts';

export const DER = 0;
export const ABA = 1;
export const IZQ = 2;
export const ARR = 3;
export type Dir = 0 | 1 | 2 | 3;
export const DIRS: readonly Dir[] = [DER, ABA, IZQ, ARR];

export const MUERTO = 255;

// Lo que le importa al movimiento, precalculado por tipo.
export const B_EMPUJA = 1;
export const B_DURO = 2;
export const B_PUERTA = 4;
export const B_HUNDE = 8;
export const B_MALO = 16;
export const B_META = 32;
export const B_TU = 64;
export const B_ABRE = 128;

// Qué ha pasado en el último paso (se combinan).
export const S_EMPUJON = 1;
export const S_REGLAS = 2;
export const S_HUNDIDO = 4;
export const S_MUERTE = 8;
export const S_ABIERTO = 16;
export const S_TRANSFORMA = 32;
export const S_GANA = 64;
export const S_PALABRA = 128;

const bit = (p: number): number => 1 << p;
const TU = bit(PROP.TU);
const META = bit(PROP.META);
const DURO = bit(PROP.DURO);
const EMPUJA = bit(PROP.EMPUJA);
const HUNDE = bit(PROP.HUNDE);
const MALO = bit(PROP.MALO);
const ABRE = bit(PROP.ABRE);
const CIERRA = bit(PROP.CIERRA);

/**
 * Un número al azar por cada regla posible. La firma de un conjunto de reglas es la suma de los suyos, y
 * así "la roca es META y el muro es TÚ" no se confunde con "la roca es TÚ y el muro es META".
 */
const FIRMAS = new Int32Array(TXT_NOMBRE * 128);
{
  const azar = new Azar(1982, 48);
  for (let i = 0; i < FIRMAS.length; i++) FIRMAS[i] = azar.bruto() | 0;
}

export interface Regla {
  sujeto: number;
  /** Tipo de la palabra de la derecha: una propiedad o el nombre de otra cosa. */
  objeto: number;
  /** Casillas de la frase, en orden de lectura. */
  celdas: number[];
}

/**
 * Lo que no se va a mover nunca (ver esencia.ts). El motor lo trata como parte del suelo, y así solo
 * tiene que ocuparse de unas pocas piezas.
 */
export interface Fondo {
  /** Qué hay fijo en cada casilla, o NADIE. */
  readonly tipo: Uint8Array;
  /** Reglas escritas con palabras fijas que nadie puede romper ni alargar. */
  readonly reglas: readonly (readonly [sujeto: number, objeto: number])[];
  /** Palabras ES fijas con las que sí se puede llegar a formar una frase, y en qué sentido se lee. */
  readonly eses: readonly (readonly [celda: number, dir: Dir])[];
}
export const NADIE = 255;

/** Copia de las reglas activas, para volver a ellas sin tener que leer el tablero otra vez. */
export interface FotoReglas {
  readonly props: Uint8Array;
  readonly bits: Uint8Array;
  readonly transforma: Int8Array;
  readonly sujetos: readonly number[];
  readonly hayTransforma: boolean;
  readonly firma: number;
  readonly algunas: number;
}

export class Motor {
  readonly ancho: number;
  readonly alto: number;
  readonly celdas: number;
  readonly n: number;
  /** vecino[dir · celdas + c] = casilla de al lado, o MUERTO si se sale. */
  readonly vecino: Uint8Array;

  readonly estado: Uint8Array;
  readonly tipo: Uint8Array;
  readonly pos: Uint8Array;

  /** Propiedades de cada tipo según las reglas activas. */
  readonly props = new Uint8Array(NUM_TIPOS);
  readonly bits = new Uint8Array(NUM_TIPOS);
  /** transforma[cosa] = en qué se convierte, o -1. */
  readonly transforma = new Int8Array(TXT_NOMBRE).fill(-1);
  hayTransforma = false;
  /** Una regla (sujeto · 256 + objeto) que no hace efecto aunque esté escrita. Sirve para saber si hace falta. */
  ignora = -1;
  /** Una regla que hace efecto aunque no esté escrita. */
  siempre = -1;
  /** Número que identifica el conjunto de reglas activas. */
  firma = 0;
  /** Todas las propiedades que tiene alguna cosa: si nadie HUNDE, no hay que buscar hundidos. */
  private algunas = 0;

  /** Todos los `bits` de los objetos de cada casilla, juntos. */
  readonly rejilla: Uint8Array;
  private readonly cuenta: Uint8Array;

  sucesos = 0;
  /** Por qué y dónde desapareció cada objeto que ya no está. */
  readonly causa: Uint8Array;
  readonly tumba: Uint8Array;

  private readonly texto: Uint8Array;
  private palabras: number[] | null = null;
  private eses: number[] = [];
  /** Cosas que tienen ahora mismo alguna regla. */
  private readonly sujetos: number[] = [];
  private readonly enCadena: Uint8Array;
  private readonly cadena: Uint8Array;
  private readonly tus: Int16Array;
  private textoCambia = false;
  private readonly fondo: Fondo | null;
  /** La rejilla cuando solo está lo que no se mueve. */
  private readonly rejillaFija: Uint8Array;

  constructor(ancho: number, alto: number, n: number, fondo: Fondo | null = null) {
    this.ancho = ancho;
    this.alto = alto;
    this.celdas = ancho * alto;
    this.n = n;
    if (this.celdas >= MUERTO) throw new Error('Tablero demasiado grande');
    this.vecino = new Uint8Array(4 * this.celdas);
    for (let y = 0; y < alto; y++) {
      for (let x = 0; x < ancho; x++) {
        const c = y * ancho + x;
        this.vecino[DER * this.celdas + c] = x < ancho - 1 ? c + 1 : MUERTO;
        this.vecino[ABA * this.celdas + c] = y < alto - 1 ? c + ancho : MUERTO;
        this.vecino[IZQ * this.celdas + c] = x > 0 ? c - 1 : MUERTO;
        this.vecino[ARR * this.celdas + c] = y > 0 ? c - ancho : MUERTO;
      }
    }
    this.estado = new Uint8Array(2 * n);
    this.tipo = this.estado.subarray(0, n);
    this.pos = this.estado.subarray(n);
    this.rejilla = new Uint8Array(this.celdas);
    this.cuenta = new Uint8Array(this.celdas);
    this.causa = new Uint8Array(n);
    this.tumba = new Uint8Array(n);
    this.texto = new Uint8Array(this.celdas);
    this.enCadena = new Uint8Array(this.celdas);
    this.cadena = new Uint8Array(Math.max(ancho, alto) + 1);
    this.tus = new Int16Array(n);
    this.bits.fill(B_EMPUJA, TXT_NOMBRE); // las palabras siempre se empujan
    this.fondo = fondo;
    this.rejillaFija = new Uint8Array(this.celdas);
    fondo?.tipo.forEach((t, c) => {
      if (t === NADIE) return;
      this.rejillaFija[c] = B_DURO;
      if (esPalabra(t)) this.texto[c] = t;
    });
  }

  fotoReglas(): FotoReglas {
    return {
      props: this.props.slice(0, TXT_NOMBRE), bits: this.bits.slice(0, TXT_NOMBRE), transforma: this.transforma.slice(),
      sujetos: this.sujetos.slice(), hayTransforma: this.hayTransforma, firma: this.firma, algunas: this.algunas,
    };
  }

  /** Pone unas reglas ya conocidas. Tienen que ser las que hay escritas en el tablero. */
  ponReglas(f: FotoReglas): void {
    const { sujetos } = this;
    for (let k = 0; k < sujetos.length; k++) {
      const t = sujetos[k]!;
      this.props[t] = 0;
      this.bits[t] = 0;
      this.transforma[t] = -1;
    }
    sujetos.length = 0;
    for (let k = 0; k < f.sujetos.length; k++) {
      const t = f.sujetos[k]!;
      sujetos.push(t);
      this.props[t] = f.props[t]!;
      this.bits[t] = f.bits[t]!;
      this.transforma[t] = f.transforma[t]!;
    }
    this.hayTransforma = f.hayTransforma;
    this.firma = f.firma;
    this.algunas = f.algunas;
    this.textoCambia = false;
  }

  /** Pone el tablero en ese estado y lee las reglas que hay escritas. */
  carga(estado: Uint8Array): void {
    this.estado.set(estado);
    this.sucesos = 0;
    if (!this.palabras) {
      this.palabras = [];
      for (let i = 0; i < this.n; i++) {
        if (esPalabra(this.tipo[i]!)) this.palabras.push(i);
        if (this.tipo[i] === TXT_ES) this.eses.push(i);
      }
    }
    this.analiza();
  }

  /** ¿Queda alguien a quien mover? */
  hayTu(): boolean {
    for (let i = 0; i < this.n; i++) {
      if (this.pos[i] !== MUERTO && this.bits[this.tipo[i]!]! & B_TU) return true;
    }
    return false;
  }

  /** Mueve a TÚ una casilla. Devuelve falso si no ha cambiado nada. */
  paso(dir: Dir): boolean {
    const { n, tipo, pos, bits, tus } = this;
    this.sucesos = 0;
    let nTu = 0;
    for (let i = 0; i < n; i++) {
      if (pos[i] !== MUERTO && bits[tipo[i]!]! & B_TU) tus[nTu++] = i;
    }
    if (nTu === 0) return false;

    // Primero los que van delante, para que una fila entera pueda avanzar a la vez.
    if (nTu > 1) {
      const s = dir === DER || dir === ABA ? -1 : 1;
      for (let a = 1; a < nTu; a++) {
        const v = tus[a]!;
        const kv = s * pos[v]!;
        let b = a - 1;
        while (b >= 0 && s * pos[tus[b]!]! > kv) {
          tus[b + 1] = tus[b]!;
          b--;
        }
        tus[b + 1] = v;
      }
    }

    let movio = false;
    this.llenaRejilla();
    for (let k = 0; k < nTu; k++) {
      if (this.mueve(tus[k]!, dir)) {
        movio = true;
        if (k < nTu - 1) this.llenaRejilla();
      }
    }
    if (!movio) return false;
    this.resuelve();
    return true;
  }

  /** Como `paso`, cuando ya se sabe quién es el único TÚ y la rejilla está hecha. */
  pasoDe(tu: number, dir: Dir): boolean {
    this.sucesos = 0;
    if (!this.mueve(tu, dir)) return false;
    this.resuelve();
    return true;
  }

  private mueve(i: number, dir: Dir): boolean {
    const { n, tipo, pos, bits, rejilla, vecino, cadena, enCadena } = this;
    const base = dir * this.celdas;
    const destino = vecino[base + pos[i]!]!;
    if (destino === MUERTO) return false;

    // Recorre la fila de cosas que habría que empujar hasta encontrar hueco.
    let c = destino;
    let largo = 0;
    let abre = (bits[tipo[i]!]! & B_ABRE) !== 0;
    for (;;) {
      const f = rejilla[c]!;
      if (f & B_DURO) return false;
      if (f & B_PUERTA) {
        if (!abre) return false;
        break; // una llave sí puede entrar en la casilla de la puerta
      }
      if (!(f & B_EMPUJA)) break;
      cadena[largo++] = c;
      abre = false;
      if (f & B_ABRE) {
        for (let j = 0; j < n; j++) {
          if (pos[j] === c && (bits[tipo[j]!]! & (B_ABRE | B_EMPUJA)) === (B_ABRE | B_EMPUJA)) abre = true;
        }
      }
      c = vecino[base + c]!;
      if (c === MUERTO) return false;
    }

    if (largo > 0) {
      for (let k = 0; k < largo; k++) enCadena[cadena[k]!] = 1;
      for (let j = 0; j < n; j++) {
        const p = pos[j]!;
        if (p !== MUERTO && enCadena[p] && bits[tipo[j]!]! & B_EMPUJA) {
          pos[j] = vecino[base + p]!;
          if (esPalabra(tipo[j]!)) {
            this.textoCambia = true;
            this.sucesos |= S_PALABRA;
          }
        }
      }
      for (let k = 0; k < largo; k++) enCadena[cadena[k]!] = 0;
      this.sucesos |= S_EMPUJON;
    }
    pos[i] = destino;
    return true;
  }

  /** Después de moverse: reglas nuevas, transformaciones, lo que se hunde, lo que muere, y si se gana. */
  private resuelve(): void {
    const antes = this.firma;
    for (let vuelta = 0; vuelta < 4; vuelta++) {
      if (this.textoCambia) {
        this.analiza();
        this.textoCambia = false;
      }
      if (this.hayTransforma) this.aplicaTransformaciones();
      this.interactua();
      if (!this.textoCambia) break; // si se ha hundido una palabra, hay que releer las reglas
    }
    if (this.firma !== antes) this.sucesos |= S_REGLAS;
    if (this.haGanado()) this.sucesos |= S_GANA;
  }

  private aplicaTransformaciones(): void {
    const { n, tipo, pos, transforma } = this;
    for (let i = 0; i < n; i++) {
      const t = tipo[i]!;
      if (pos[i] === MUERTO || esPalabra(t)) continue;
      const nuevo = transforma[t]!;
      if (nuevo >= 0) {
        tipo[i] = nuevo;
        this.sucesos |= S_TRANSFORMA;
      }
    }
  }

  private elimina(i: number, causa: number): void {
    if (esPalabra(this.tipo[i]!)) this.textoCambia = true;
    this.cuenta[this.pos[i]!]!--;
    this.tumba[i] = this.pos[i]!;
    this.pos[i] = MUERTO;
    this.causa[i] = causa;
    this.sucesos |= causa;
  }

  private interactua(): void {
    const { n, tipo, pos, props, cuenta, algunas } = this;
    if (!(algunas & (HUNDE | MALO | CIERRA))) return;
    cuenta.fill(0);
    for (let i = 0; i < n; i++) if (pos[i] !== MUERTO) cuenta[pos[i]!]!++;

    for (let i = 0; algunas & HUNDE && i < n; i++) {
      const c = pos[i]!;
      if (c === MUERTO || !(props[tipo[i]!]! & HUNDE) || cuenta[c]! < 2) continue;
      // Se hunde con lo primero que comparta su casilla (por tipo, para que no dependa del orden).
      let otro = -1;
      for (let j = 0; j < n; j++) {
        if (j !== i && pos[j] === c && (otro < 0 || tipo[j]! < tipo[otro]!)) otro = j;
      }
      if (otro < 0) continue;
      this.elimina(otro, S_HUNDIDO);
      this.elimina(i, S_HUNDIDO);
    }

    for (let i = 0; algunas & MALO && i < n; i++) {
      const c = pos[i]!;
      if (c === MUERTO || !(props[tipo[i]!]! & TU) || cuenta[c]! < 2) continue;
      for (let j = 0; j < n; j++) {
        if (j !== i && pos[j] === c && props[tipo[j]!]! & MALO) {
          this.elimina(i, S_MUERTE);
          break;
        }
      }
    }

    for (let i = 0; algunas & CIERRA && i < n; i++) {
      const c = pos[i]!;
      if (c === MUERTO || !(props[tipo[i]!]! & CIERRA) || cuenta[c]! < 2) continue;
      for (let j = 0; j < n; j++) {
        if (j !== i && pos[j] === c && props[tipo[j]!]! & ABRE) {
          this.elimina(i, S_ABIERTO);
          // La llave se gasta. Pero si quien abre eres tú, sigues jugando.
          if (!(props[tipo[j]!]! & TU)) this.elimina(j, S_ABIERTO);
          break;
        }
      }
    }
  }

  haGanado(): boolean {
    const { n, tipo, pos, props } = this;
    if (!(this.algunas & META)) return false;
    for (let i = 0; i < n; i++) {
      const c = pos[i]!;
      if (c === MUERTO || !(props[tipo[i]!]! & TU)) continue;
      for (let j = 0; j < n; j++) {
        if (pos[j] === c && props[tipo[j]!]! & META) return true;
      }
    }
    return false;
  }

  llenaRejilla(): void {
    const { n, tipo, pos, bits, rejilla } = this;
    rejilla.set(this.rejillaFija);
    for (let i = 0; i < n; i++) {
      const c = pos[i]!;
      if (c !== MUERTO) rejilla[c]! |= bits[tipo[i]!]!;
    }
  }

  /** Lee el tablero y deduce qué propiedades tiene cada cosa. */
  analiza(): void {
    const { props, bits, transforma, sujetos } = this;
    for (let k = 0; k < sujetos.length; k++) {
      const s = sujetos[k]!;
      props[s] = 0;
      bits[s] = 0;
      transforma[s] = -1;
    }
    sujetos.length = 0;
    this.hayTransforma = false;
    this.firma = 0;
    this.algunas = 0;
    this.leeTodo(null);

    for (let k = 0; k < sujetos.length; k++) {
      const t = sujetos[k]!;
      if (transforma[t] === t) transforma[t] = -1; // "LA ROCA ES ROCA": se queda como está
      else if (transforma[t]! >= 0) this.hayTransforma = true;
      const p = props[t]!;
      this.algunas |= p;
      let b = 0;
      // Una llave (ABRE) también se empuja, y una puerta (CIERRA) también corta el paso:
      // así hacen falta menos frases en el tablero.
      if (p & (EMPUJA | ABRE)) b |= B_EMPUJA;
      else if (p & CIERRA) b |= B_PUERTA;
      else if (p & DURO) b |= B_DURO;
      if (p & HUNDE) b |= B_HUNDE;
      if (p & MALO) b |= B_MALO;
      if (p & META) b |= B_META;
      if (p & TU) b |= B_TU;
      if (p & ABRE) b |= B_ABRE;
      bits[t] = b;
    }
  }

  /** Pone las palabras en su casilla, lee todas las frases y vuelve a dejar limpia la hoja. */
  private leeTodo(apunta: Regla[] | null): void {
    const { tipo, pos, texto, eses } = this;
    const palabras = this.palabras!;
    for (let k = 0; k < palabras.length; k++) {
      const i = palabras[k]!;
      if (pos[i] !== MUERTO) texto[pos[i]!] = tipo[i]!;
    }
    if (this.siempre >= 0) this.regla(this.siempre >> 8, this.siempre & 255);
    if (this.fondo) {
      for (const [sujeto, objeto] of this.fondo.reglas) this.regla(sujeto, objeto);
      for (const [c, dir] of this.fondo.eses) this.lee(c, dir, apunta);
    }
    for (let k = 0; k < eses.length; k++) {
      const c = pos[eses[k]!]!;
      if (c === MUERTO) continue;
      this.lee(c, DER, apunta);
      this.lee(c, ABA, apunta);
    }
    for (let k = 0; k < palabras.length; k++) {
      const c = pos[palabras[k]!]!;
      if (c !== MUERTO) texto[c] = 0;
    }
  }

  /** Lee la frase que pasa por un ES en ese sentido: NOMBRE (Y NOMBRE)* ES COSA (Y COSA)*. */
  private lee(es: number, dir: Dir, apunta: Regla[] | null): void {
    const { texto, vecino, celdas } = this;
    const adelante = dir * celdas;
    const atras = (dir + 2) * celdas;
    const primero = vecino[atras + es]!;
    if (primero === MUERTO || !esNombre(texto[primero]!)) return;
    const tras = vecino[adelante + es]!;
    if (tras === MUERTO || !(esNombre(texto[tras]!) || esPropiedad(texto[tras]!))) return;

    for (let s = primero; ;) {
      for (let o = tras; ;) {
        this.regla(texto[s]! - TXT_NOMBRE, texto[o]!);
        if (apunta) {
          const frase: number[] = [];
          for (let c = s; ; c = vecino[adelante + c]!) {
            frase.push(c);
            if (c === o) break;
          }
          apunta.push({ sujeto: texto[s]! - TXT_NOMBRE, objeto: texto[o]!, celdas: frase });
        }
        const y = vecino[adelante + o]!;
        if (y === MUERTO || texto[y] !== TXT_Y) break;
        const otro = vecino[adelante + y]!;
        if (otro === MUERTO || !(esNombre(texto[otro]!) || esPropiedad(texto[otro]!))) break;
        o = otro;
      }
      const y = vecino[atras + s]!;
      if (y === MUERTO || texto[y] !== TXT_Y) break;
      const otro = vecino[atras + y]!;
      if (otro === MUERTO || !esNombre(texto[otro]!)) break;
      s = otro;
    }
  }

  private regla(sujeto: number, objeto: number): void {
    if (sujeto * 256 + objeto === this.ignora) return;
    if (!this.props[sujeto] && this.transforma[sujeto] === -1) this.sujetos.push(sujeto);
    // Las reglas repetidas no cambian la firma; por eso solo se suma la primera vez.
    if (esPropiedad(objeto)) {
      const b = 1 << (objeto - TXT_PROP);
      if (this.props[sujeto]! & b) return;
      this.props[sujeto]! |= b;
    } else {
      const destino = objeto - TXT_NOMBRE;
      const ya = this.transforma[sujeto]!;
      if (ya === destino) return;
      // Si una cosa tuviera que convertirse en dos, gana siempre la misma.
      // "X ES X" manda sobre cualquier otra: la cosa se queda como está.
      if (ya < 0 || destino === sujeto || (ya !== sujeto && destino < ya)) this.transforma[sujeto] = destino;
    }
    this.firma = (this.firma + FIRMAS[sujeto * 128 + objeto]!) | 0;
  }

  /** Las reglas activas con las casillas de cada frase, para iluminarlas en pantalla. */
  reglas(): Regla[] {
    const lista: Regla[] = [];
    this.leeTodo(lista);
    this.analiza(); // leer dos veces ha sumado las reglas dos veces: se deja todo como estaba
    return lista;
  }
}
