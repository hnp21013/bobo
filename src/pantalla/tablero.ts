// Dibuja un tablero en un lienzo: suelo, cosas, palabras y los marcos de las frases que valen.

import { MUERTO, type Motor, type Regla } from '../juego/motor.ts';
import { COSA, PROP, esPalabra, esPropiedad, palabraProp, propConcordada, textoDe, TXT_PROP } from '../juego/palabras.ts';
import type { Tema } from '../juego/temas.ts';
import { AMARILLO, AZUL, BLANCO, BRILLO, ROJO, VERDE } from './colores.ts';
import { COSA_DIBUJO, LADO, colorDe, ficha } from './fichas.ts';
import type { Dibujo, Lienzo } from './lienzo.ts';

/** Lo que hay que saber de un tablero para dibujarlo. */
export interface Vista {
  ancho: number;
  alto: number;
  tipo: ArrayLike<number>;
  pos: ArrayLike<number>;
  reglas: readonly Regla[];
}

export interface Detalles {
  bobo?: number;
  /** Fotograma: cambia unas cuatro veces por segundo. */
  foto?: number;
  /** Desplazamiento en píxeles de cada objeto que se está moviendo. */
  mueve?: (i: number) => readonly [number, number];
  /** Fotograma de los TÚ y hacia dónde miran. */
  fotoTu?: number;
  miraIzquierda?: boolean;
  /** Objetos que no se dibujan. */
  oculta?: (i: number) => boolean;
}

/** Lo que está en el suelo se pinta antes que lo que se le pone encima. */
const CAPA_BAJA = new Set<number>([COSA.AGUA, COSA.LAVA, COSA.HOYO]);
/** El resto de criaturas solo cambian de fotograma cuando se mueven. */
const SE_MUEVE_SOLA = new Set<number>([COSA.AGUA, COSA.LAVA, COSA.FUEGO, COSA.BANDERA, COSA.ARANA]);

const MATAS: Record<string, readonly [color: number, puntos: readonly (readonly [number, number])[]]> = {
  bosque: [VERDE, [[4, 9], [5, 10], [6, 8], [6, 9], [6, 10], [8, 9], [7, 10]]],
  granja: [VERDE, [[9, 4], [10, 5], [11, 3], [11, 4], [11, 5], [4, 11], [5, 12], [6, 10], [6, 11], [6, 12]]],
  castillo: [AZUL, [[3, 5], [4, 5], [5, 5], [5, 6], [10, 11], [11, 11], [10, 10]]],
  desierto: [AMARILLO, [[4, 6], [9, 10], [11, 5]]],
  volcan: [ROJO, [[4, 5], [5, 6], [6, 6], [7, 7], [7, 8], [8, 9]]],
  nieve: [BLANCO, [[5, 5], [10, 9]]],
  espacio: [BLANCO, [[4, 11]]],
};

/** Adornos del suelo: siempre los mismos para el mismo tablero, y nunca parecen objetos. */
function pintaSuelo(l: Lienzo, ancho: number, alto: number, tema: Tema, ox: number, oy: number): void {
  const [color, puntos] = MATAS[tema.id] ?? MATAS['castillo']!;
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      const azar = (Math.imul(x * 7 + y * 31 + ancho * 131 + alto, 0x9e3779b1) >>> 24) % 9;
      if (azar < 2) for (const [i, j] of puntos) l.punto(ox + x * LADO + (azar ? i : 15 - i), oy + y * LADO + j, color);
      // Un puntito en cada esquina ayuda a contar casillas.
      if (x > 0 && y > 0) l.punto(ox + x * LADO, oy + y * LADO, AZUL);
    }
  }
}

/** Qué se lee en cada palabra según las frases en las que está: ES o ERES, DURO o DURA. */
function lecturas(reglas: readonly Regla[]): Map<number, string> {
  const textos = new Map<number, string>();
  for (const r of reglas) {
    if (!esPropiedad(r.objeto)) continue;
    const p = r.objeto - TXT_PROP;
    textos.set(r.celdas[r.celdas.length - 1]!, propConcordada(p, r.sujeto));
    // El ES va siempre justo antes de lo que afirma, salvo en las frases largas con Y.
    if (p === PROP.TU && r.celdas.length === 3) textos.set(r.celdas[1]!, 'ERES');
  }
  return textos;
}

/**
 * Los lados azules separan cada palabra de la de al lado: si no, donde pone "BOBO ERES TÚ" se lee
 * "BOER TÚ". Las rayas de arriba y abajo solo se encienden en las frases que valen.
 */
function pintaCaja(l: Lienzo, x: number, y: number, encendida: number | null): void {
  l.caja(x, y, 1, LADO, AZUL + BRILLO);
  l.caja(x + LADO - 1, y, 1, LADO, AZUL + BRILLO);
  if (encendida === null) return;
  l.caja(x, y, LADO, 1, encendida);
  l.caja(x, y + LADO - 1, LADO, 1, encendida);
}

/** Enciende las palabras de una frase. */
export function enciende(l: Lienzo, r: Regla, ancho: number, color: number): void {
  for (const c of r.celdas) pintaCaja(l, (c % ancho) * LADO, Math.floor(c / ancho) * LADO, color);
}

export function pintaTablero(l: Lienzo, v: Vista, tema: Tema, ox: number, oy: number, d: Detalles = {}): void {
  const { bobo = AMARILLO + BRILLO, foto = 0, fotoTu = 0, mueve, oculta, miraIzquierda = false } = d;
  pintaSuelo(l, v.ancho, v.alto, tema, ox, oy);

  const activas = new Set(v.reglas.flatMap((r) => r.celdas));
  const textos = lecturas(v.reglas);
  const tus = new Set(v.reglas.filter((r) => r.objeto === palabraProp(PROP.TU)).map((r) => r.sujeto));
  const capa = (t: number) => (tus.has(t) ? 3 : esPalabra(t) ? 2 : CAPA_BAJA.has(t) ? 0 : 1);

  const indices: number[] = [];
  for (let i = 0; i < v.tipo.length; i++) if (v.pos[i] !== MUERTO && !oculta?.(i)) indices.push(i);
  indices.sort((a, b) => capa(v.tipo[a]!) - capa(v.tipo[b]!) || a - b);

  // Una palabra encima de una roca la tapa entera. Para que nadie olvide que está ahí, de vez en cuando la
  // palabra se aparta un momento.
  const debajo = new Set<number>();
  for (const i of indices) if (!esPalabra(v.tipo[i]!)) debajo.add(v.pos[i]!);
  const asoma = foto % 6 === 5;

  for (const i of indices) {
    const t = v.tipo[i]!;
    const c = v.pos[i]!;
    if (asoma && esPalabra(t) && debajo.has(c)) continue;
    const [dx, dy] = mueve?.(i) ?? [0, 0];
    const x = ox + (c % v.ancho) * LADO + dx;
    const y = oy + Math.floor(c / v.ancho) * LADO + dy;
    let dibujo: Dibujo;
    let espejo = false;
    if (esPalabra(t)) {
      dibujo = ficha(textos.get(c) ?? textoDe(t), t, colorDe(t, bobo), activas.has(c));
    } else {
      const fotos = COSA_DIBUJO[t]!;
      const cual = tus.has(t) && !SE_MUEVE_SOLA.has(t) ? fotoTu : SE_MUEVE_SOLA.has(t) ? foto : 0;
      dibujo = fotos[cual % fotos.length]!;
      espejo = tus.has(t) && miraIzquierda;
    }
    l.dibuja(dibujo, x, y, { bobo, espejo });
    if (esPalabra(t)) pintaCaja(l, x, y, activas.has(c) ? BLANCO + BRILLO : null);
  }
}

export const vistaDe = (m: Motor): Vista => ({ ancho: m.ancho, alto: m.alto, tipo: m.tipo, pos: m.pos, reglas: m.reglas() });
