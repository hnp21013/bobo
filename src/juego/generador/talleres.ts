// Los talleres: cada uno es un generador distinto, con su vocabulario, su tamaño de tablero y sus
// manías. Uno se empeña en que haya que disfrazarse, otro en que haya que tirar palabras al agua,
// otro en que lo único que sobre sea la meta... De ahí sale la variedad.
//
// Un taller sabe hacer dos cosas: inventar un tablero cualquiera (casi siempre malo) y cambiar un
// poco uno que ya existe. De que salga algo bueno se encarga la forja.

import type { Azar } from '../azar.ts';
import { B_DURO, B_EMPUJA, B_PUERTA, B_TU, DIRS, MUERTO, Motor } from '../motor.ts';
import {
  COSA, PROP, TXT_ES, TXT_Y, esNombre, esPalabra, esPropiedad, palabraDe, palabraProp,
} from '../palabras.ts';
import {
  NADA, bocetoDeTexto, bocetoVacio, casillasCon, conFila, copia, estadoDe, gira, sinFila, sitiosFijos, vacias, type Boceto,
} from './boceto.ts';
import { TRUCOS } from './trucos.ts';

const { BOBO, PATO, ROBOT, MURO, VALLA, ROCA, CAJA, AGUA, HOYO, FUEGO, PINCHO, BANDERA, COPA, LLAVE, PUERTA, FLOR } = COSA;
const { TU, META, DURO, EMPUJA, HUNDE, MALO, ABRE, CIERRA } = PROP;

export interface Taller {
  id: string;
  /** Lado más corto y más largo del tablero. */
  lados: readonly [number, number];
  /** Las cosas que usa, además de BOBO. */
  cosas: readonly number[];
  props: readonly number[];
  /** Ideas que más le gustan (basta con que el nombre de la idea contenga el texto). */
  gustos: readonly string[];
  /** Cuántas veces de cada cien pone alguna Y. */
  y?: number;
}

export const TALLERES: readonly Taller[] = [
  { id: 'disfraces', lados: [5, 8], cosas: [MURO, PATO, ROCA, BANDERA], props: [TU, META, DURO, EMPUJA], gustos: ['=TÚ'] },
  { id: 'baile', lados: [5, 7], cosas: [MURO, LLAVE, BANDERA, PUERTA], props: [TU, META, DURO, ABRE, CIERRA], gustos: ['=TÚ', '=ABRE'] },
  { id: 'metamorfosis', lados: [5, 7], cosas: [MURO, FLOR, ROCA, BANDERA], props: [TU, META, DURO, EMPUJA], gustos: ['>'] },
  { id: 'brujas', lados: [5, 7], cosas: [MURO, PATO, FLOR, AGUA], props: [TU, META, DURO, HUNDE], gustos: ['>', '=TÚ'] },
  { id: 'puentes', lados: [5, 8], cosas: [MURO, AGUA, BANDERA], props: [TU, META, DURO, HUNDE], gustos: ['hundir palabra', 'agua='] },
  { id: 'marineros', lados: [6, 8], cosas: [MURO, AGUA, ROCA, BANDERA], props: [TU, META, DURO, HUNDE, EMPUJA], gustos: ['hundir palabra', '=HUNDE', 'roca>'] },
  { id: 'cerrajeros', lados: [5, 8], cosas: [MURO, LLAVE, PUERTA, BANDERA], props: [TU, META, DURO, ABRE, CIERRA], gustos: ['=ABRE', '=CIERRA', '≠CIERRA'] },
  { id: 'ladrones', lados: [6, 8], cosas: [MURO, LLAVE, PUERTA, ROCA, BANDERA], props: [TU, META, DURO, ABRE, CIERRA, EMPUJA], gustos: ['=ABRE', '=CIERRA', 'puerta'] },
  { id: 'albañiles', lados: [6, 8], cosas: [MURO, VALLA, BANDERA], props: [TU, META, DURO, EMPUJA], gustos: ['muro=', 'muro>', 'muro≠'] },
  { id: 'bomberos', lados: [5, 8], cosas: [MURO, FUEGO, BANDERA, ROCA], props: [TU, META, DURO, MALO, EMPUJA], gustos: ['malo=', 'malo>', 'sacrificarse'] },
  { id: 'temerarios', lados: [5, 7], cosas: [MURO, FUEGO, PATO, BANDERA], props: [TU, META, DURO, MALO], gustos: ['malo=TÚ', 'sacrificarse', 'ser varios', '=TÚ'] },
  { id: 'mudanzas', lados: [6, 8], cosas: [MURO, BANDERA, ROCA, AGUA], props: [TU, META, DURO, EMPUJA, HUNDE], gustos: ['premio=EMPUJA', 'premio≠', '≠EMPUJA'] },
  { id: 'tacaños', lados: [5, 7], cosas: [MURO, BANDERA, ROCA], props: [TU, META, DURO, EMPUJA], gustos: ['≠META', '≠EMPUJA', '≠DURO'] },
  { id: 'sin meta', lados: [5, 7], cosas: [MURO, ROCA, PATO, LLAVE], props: [TU, META, DURO, EMPUJA], gustos: ['=META'] },
  { id: 'gemelos', lados: [5, 7], cosas: [MURO, ROCA, FUEGO, BANDERA], props: [TU, META, DURO, EMPUJA, MALO], gustos: ['ser varios', 'sacrificarse', 'bobo≠'], y: 40 },
  { id: 'poetas', lados: [6, 8], cosas: [MURO, ROCA, BANDERA, FLOR], props: [TU, META, DURO, EMPUJA], gustos: ['=TÚ', '=META'], y: 100 },
  { id: 'rebote', lados: [6, 8], cosas: [MURO, ROCA, PUERTA, BANDERA], props: [TU, META, DURO, EMPUJA, CIERRA], gustos: ['=DURO', '=CIERRA', '≠DURO'] },
  { id: 'piratas', lados: [6, 8], cosas: [MURO, AGUA, LLAVE, PUERTA, BANDERA], props: [TU, META, DURO, HUNDE, ABRE, CIERRA], gustos: ['hundir', 'abrir', '>'] },
  { id: 'desván', lados: [6, 9], cosas: [MURO, VALLA, ROCA, CAJA, AGUA, HOYO, FUEGO, PINCHO, BANDERA, COPA, PATO, ROBOT, LLAVE, PUERTA, FLOR], props: [TU, META, DURO, EMPUJA, HUNDE, MALO, ABRE, CIERRA], gustos: [], y: 15 },
];

/** La regla de toda la vida de cada cosa. */
const COSTUMBRE: Record<number, number> = {
  [MURO]: DURO, [VALLA]: DURO, [ROCA]: EMPUJA, [CAJA]: EMPUJA, [AGUA]: HUNDE, [HOYO]: HUNDE, [FUEGO]: MALO, [PINCHO]: MALO,
  [BANDERA]: META, [COPA]: META, [LLAVE]: ABRE, [PUERTA]: CIERRA,
};

/** Una frase que ya está escrita y que nadie puede tocar. Suele ser la de costumbre; a veces, un disparate. */
function fraseFija(az: Azar, t: Taller): number[] {
  const cosa = az.uno(t.cosas);
  const prop = COSTUMBRE[cosa];
  if (prop !== undefined && t.props.includes(prop) && az.porciento(75)) return [palabraDe(cosa), TXT_ES, palabraProp(prop)];
  return [palabraDe(cosa), TXT_ES, palabraProp(az.uno(t.props.filter((p) => p !== TU)))];
}

const FRASE_MURO = [palabraDe(MURO), TXT_ES, palabraProp(DURO)];
const FRASE_BOBO = [palabraDe(BOBO), TXT_ES, palabraProp(TU)];

function escribeFija(az: Azar, b: Boceto, frase: number[]): void {
  const sitios = sitiosFijos(b, frase.length);
  if (sitios.length) az.uno(sitios).forEach((c, i) => { b.casilla[c] = frase[i]!; });
}

/** Escribe la frase en cualquier sitio, probablemente a tiro de que la rompan. */
function escribeSuelta(az: Azar, b: Boceto, frase: number[]): void {
  const vertical = az.porciento(50);
  const paso = vertical ? b.ancho : 1;
  const sitios = vacias(b).filter((c) => (vertical ? Math.floor(c / b.ancho) + frase.length <= b.alto : (c % b.ancho) + frase.length <= b.ancho)
    && frase.every((_, i) => b.casilla[c + i * paso] === NADA));
  if (!sitios.length) return;
  const c = az.uno(sitios);
  frase.forEach((t, i) => { b.casilla[c + i * paso] = t; });
}

/** Una pared recta. Puede ser un trozo suelto o partir el tablero en dos, con algo en el paso. */
function pared(az: Azar, b: Boceto, t: Taller, entera: boolean): void {
  const vertical = az.porciento(50);
  const [largo, fondo] = vertical ? [b.alto, b.ancho] : [b.ancho, b.alto];
  const cosa = az.porciento(78) ? MURO : az.uno(t.cosas);
  const k = az.entre(1, fondo - 2);
  const desde = entera ? 0 : az.hasta(largo - 1);
  const hasta = entera ? largo : Math.min(largo, desde + az.entre(2, 4));
  const paso = az.porciento(entera ? 75 : 40) ? az.entre(desde, hasta - 1) : -1;
  for (let j = desde; j < hasta; j++) {
    const c = vertical ? j * b.ancho + k : k * b.ancho + j;
    if (b.casilla[c] !== NADA) continue;
    if (j !== paso) b.casilla[c] = cosa;
    else if (az.porciento(65)) b.casilla[c] = az.uno(t.cosas);
  }
}

const SEMILLAS = TRUCOS.map((t) => bocetoDeTexto(t.dibujo));

/** Un tablero nuevo: uno de los trucos, retocado a ciegas, o uno al azar. */
export function inventa(az: Azar, t: Taller): Boceto {
  if (az.porciento(45)) {
    const s = az.uno(SEMILLAS);
    const todas = Array.from(s.casilla, (_, c) => c);
    return retoca(az, t, s, { camino: todas, piezas: todas.filter((c) => s.casilla[c] !== NADA) }, az.uno(SEMILLAS));
  }
  const b = bocetoVacio(az.entre(...t.lados), az.entre(...t.lados));
  const pon = (tipo: number): void => {
    const v = vacias(b);
    if (v.length) b.casilla[az.uno(v)] = tipo;
  };
  const cosa = () => az.uno(t.cosas);

  if (az.porciento(12)) escribeFija(az, b, [palabraDe(cosa()), TXT_ES, palabraProp(TU)]); // se empieza siendo otro
  else (az.porciento(60) ? escribeFija : escribeSuelta)(az, b, FRASE_BOBO);
  if (az.porciento(88)) (az.porciento(88) ? escribeFija : escribeSuelta)(az, b, FRASE_MURO);
  for (let i = az.hasta(3); i > 0; i--) escribeFija(az, b, fraseFija(az, t));
  if (az.porciento(70)) pared(az, b, t, true);
  for (let i = az.hasta(3); i > 0; i--) pared(az, b, t, az.porciento(30));

  pon(BOBO);
  for (let i = az.entre(1, 4); i > 0; i--) pon(cosa());
  for (let i = az.entre(1, 2); i > 0; i--) pon(TXT_ES);
  if (az.porciento(70)) pon(palabraProp(META));
  for (let i = az.entre(1, 3); i > 0; i--) pon(palabraDe(az.porciento(25) ? BOBO : cosa()));
  for (let i = az.hasta(3); i > 0; i--) pon(palabraProp(az.uno(t.props)));
  if (az.porciento(t.y ?? 0)) pon(TXT_Y);
  // Quien empieza siendo TÚ tiene que estar en el tablero.
  for (const c of casillasCon(b, (x) => x === palabraProp(TU))) {
    for (const paso of [1, b.ancho]) {
      const s = c - 2 * paso;
      if (s >= 0 && b.casilla[c - paso] === TXT_ES && esNombre(b.casilla[s]!)) {
        const quien = b.casilla[s]! - palabraDe(0);
        if (!b.casilla.includes(quien)) pon(quien);
      }
    }
  }
  return b;
}

/** Lo que se sabe de cómo se gana un tablero, para retocarlo con intención. */
export interface Huella {
  /** Casillas por las que pasa TÚ. */
  camino: readonly number[];
  /** Casillas donde están, al empezar, las piezas que se empujan. */
  piezas: readonly number[];
}

/**
 * Juega marcha atrás: TÚ tira de una pieza en vez de empujarla. Como desde el tablero nuevo se llega
 * al de antes con un empujón, sigue teniendo solución, y casi siempre más larga.
 */
function tira(az: Azar, b: Boceto, veces: number): void {
  for (; veces > 0; veces--) {
    const estado = estadoDe(b);
    const n = estado.length / 2;
    const m = new Motor(b.ancho, b.alto, n);
    m.carga(estado);
    m.llenaRejilla();
    let tu = -1;
    for (let i = 0; i < n; i++) if (m.bits[m.tipo[i]!]! & B_TU) { if (tu >= 0) return; tu = m.pos[i]!; }
    if (tu < 0) return;
    // Hasta dónde llega TÚ andando
    const vista = new Uint8Array(m.celdas);
    const zona = [tu];
    vista[tu] = 1;
    for (const c of zona) for (const d of DIRS) { const v = m.vecino[d * m.celdas + c]!; if (v !== MUERTO && !vista[v] && b.casilla[v] === NADA) { vista[v] = 1; zona.push(v); } }
    const tirones: [number, number, number][] = [];
    for (const c of zona) {
      for (const d of DIRS) {
        const delante = m.vecino[d * m.celdas + c]!;
        const detras = m.vecino[((d + 2) % 4) * m.celdas + c]!;
        if (delante === MUERTO || detras === MUERTO || !vista[detras] || m.rejilla[delante]! & (B_DURO | B_PUERTA) || !(m.rejilla[delante]! & B_EMPUJA)) continue;
        tirones.push([delante, c, detras]);
      }
    }
    if (!tirones.length) return;
    const [delante, c, detras] = az.uno(tirones);
    const quien = b.casilla[tu]!;
    b.casilla[tu] = NADA;
    b.casilla[c] = b.casilla[delante]!;
    b.casilla[delante] = NADA;
    b.casilla[detras] = quien;
  }
}

/** Injerta un trozo de otro tablero en este. */
function injerta(az: Azar, b: Boceto, otro: Boceto): void {
  const w = az.entre(2, Math.min(b.ancho, otro.ancho) - 1);
  const h = az.entre(2, Math.min(b.alto, otro.alto) - 1);
  const [x0, y0] = [az.hasta(b.ancho - w + 1), az.hasta(b.alto - h + 1)];
  const [x1, y1] = az.porciento(60) && x0 + w <= otro.ancho && y0 + h <= otro.alto ? [x0, y0] : [az.hasta(otro.ancho - w + 1), az.hasta(otro.alto - h + 1)];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) b.casilla[(y0 + y) * b.ancho + x0 + x] = otro.casilla[(y1 + y) * otro.ancho + x1 + x]!;
}

/** Otro tablero, parecido a este: de uno a cuatro cambios. Unos van a ciegas y otros, a hacer daño. */
export function retoca(az: Azar, t: Taller, original: Boceto, huella: Huella, otro: Boceto): Boceto {
  let b = copia(original);
  const cosa = () => az.uno(t.cosas);
  const intencion = az.hasta(100);
  if (intencion < 22) {
    tira(az, b, 1 + az.hasta(4));
    if (az.porciento(60)) return b;
  } else if (intencion < 40) {
    // Un estorbo en mitad del camino que se seguía.
    const libres = huella.camino.filter((c) => b.casilla[c] === NADA);
    if (libres.length) b.casilla[az.uno(libres)] = az.porciento(35) ? MURO : cosa();
    if (az.porciento(60)) return b;
  } else if (intencion < 52) {
    // Se cambia, o se esconde, una de las piezas que hacían falta.
    const c = az.uno(huella.piezas);
    const x = b.casilla[c]!;
    if (esNombre(x)) b.casilla[c] = palabraDe(az.porciento(25) ? BOBO : cosa());
    else if (esPropiedad(x)) b.casilla[c] = palabraProp(az.uno(t.props));
    else if (x !== NADA && x !== BOBO && !esPalabra(x)) b.casilla[c] = cosa();
    const libres = vacias(b);
    if (az.porciento(50) && libres.length) {
      b.casilla[az.uno(libres)] = x;
      if (az.porciento(50)) b.casilla[c] = NADA;
    }
    if (az.porciento(50)) return b;
  } else if (intencion < 62) {
    injerta(az, b, otro);
    if (az.porciento(60)) return b;
  }
  for (let veces = 1 + az.hasta(2) + (az.porciento(25) ? az.hasta(3) : 0); veces > 0; veces--) {
    const { ancho: w, alto: h, casilla } = b;
    const libres = vacias(b);
    const piezas = casillasCon(b, (x) => x !== NADA && x !== MURO);
    if (!piezas.length) return b;
    const pieza = az.uno(piezas);
    const que = az.hasta(100);
    if (que < 22) {
      // Una pieza, a otro sitio.
      if (!libres.length) continue;
      casilla[az.uno(libres)] = casilla[pieza]!;
      casilla[pieza] = NADA;
    } else if (que < 40) {
      // Una pieza, a la casilla de al lado; si está ocupada, se cambian.
      const x = (pieza % w) + az.uno([-1, 0, 1]);
      const y = Math.floor(pieza / w) + (x === pieza % w ? az.uno([-1, 1]) : 0);
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const otra = y * w + x;
      [casilla[otra], casilla[pieza]] = [casilla[pieza]!, casilla[otra]!];
    } else if (que < 46) {
      const otra = az.uno(piezas);
      [casilla[otra], casilla[pieza]] = [casilla[pieza]!, casilla[otra]!];
    } else if (que < 55) {
      if (libres.length) casilla[az.uno(libres)] = MURO;
    } else if (que < 63) {
      const muros = casillasCon(b, (x) => x === MURO);
      if (muros.length) casilla[az.uno(muros)] = NADA;
    } else if (que < 65) pared(az, b, t, az.porciento(30));
    else if (que < 75) {
      // Una palabra por otra de su clase, o una cosa por otra.
      const x = casilla[pieza]!;
      if (esNombre(x)) casilla[pieza] = palabraDe(az.porciento(25) ? BOBO : cosa());
      else if (esPropiedad(x)) casilla[pieza] = palabraProp(az.uno(t.props));
      else if (!esPalabra(x) && x !== BOBO) casilla[pieza] = cosa();
    } else if (que < 82) {
      if (!libres.length) continue;
      const cual = az.hasta(100);
      casilla[az.uno(libres)] = cual < 40 ? palabraDe(az.porciento(25) ? BOBO : cosa())
        : cual < 65 ? palabraProp(az.uno(t.props)) : cual < 80 ? cosa() : cual < 95 || !t.y ? TXT_ES : TXT_Y;
    } else if (que < 91) {
      if (casilla[pieza] !== BOBO) casilla[pieza] = NADA;
    } else if (que < 93) escribeFija(az, b, fraseFija(az, t));
    else if (que < 97) {
      // Quita una fila o una columna que no tenga nada importante.
      if (h <= 5) continue;
      const lisas = Array.from({ length: h }, (_, y) => y).filter((y) => {
        for (let x = 0; x < w; x++) if (casilla[y * w + x] !== NADA && casilla[y * w + x] !== MURO) return false;
        return true;
      });
      if (lisas.length) b = sinFila(b, az.uno(lisas));
    } else if (que < 98) {
      if (h < t.lados[1]) b = conFila(b, az.hasta(h + 1));
    } else b = gira(b); // así lo de las filas vale también para las columnas
  }
  return b;
}
