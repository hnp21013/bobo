// Dibuja un tablero en un lienzo: suelo, cosas, palabras y los marcos de las frases que valen.

import { MUERTO, type Motor, type Regla } from '../juego/motor.ts';
import { COSA, PROP, esPalabra, esPropiedad, palabraProp, propConcordada, textoDe, TXT_PROP } from '../juego/palabras.ts';
import type { Tema } from '../juego/temas.ts';
import { AMARILLO, AZUL, BLANCO, BRILLO, CIAN, NEGRO, ROJO, VERDE } from './colores.ts';
import { COSA_DIBUJO, LADO, colorDe, ficha } from './fichas.ts';
import type { Gesto } from './dibujos.ts';
import { cruz, destello } from './efectos.ts';
import { gestoDe } from './fichas.ts';
import type { Dibujo, Lienzo } from './lienzo.ts';
import { suerte, trama } from './trama.ts';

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
  /** El reloj, en milisegundos. Sin él no hay brillos ni pestañeos: queda una imagen quieta. */
  t?: number;
  /** La cara de los TÚ, si no es la de siempre. Las demás criaturas pestañean por su cuenta. */
  gestoTu?: (i: number) => Gesto | undefined;
  /** Están todos de fiesta. */
  fiesta?: boolean;
  /** Ancho y alto de un objeto aplastado o estirado, con los pies en su sitio. */
  talla?: (i: number) => readonly [number, number] | undefined;
  /** Un objeto que aparece (`de` es null) o que se está convirtiendo en otro: qué parte se ve ya. */
  funde?: (i: number) => { de: Dibujo | null; f: number } | undefined;
}

/** Lo que está en el suelo se pinta antes que lo que se le pone encima. */
const CAPA_BAJA = new Set<number>([COSA.AGUA, COSA.LAVA, COSA.HOYO]);
/** En fila se ven demasiado iguales: la mitad se dibujan del revés. */
const TIENE_REVES = new Set<number>([COSA.ARBOL, COSA.CACTUS, COSA.ROCA, COSA.SETA, COSA.SETO]);
/** Lo que reluce de vez en cuando, y dónde. */
const RELUCE = new Map<number, readonly (readonly [number, number])[]>([
  [COSA.GEMA, [[4, 3], [11, 5], [7, 11]]], [COSA.COPA, [[5, 3], [11, 6]]], [COSA.LLAVE, [[4, 4], [13, 7]]],
  [COSA.LUNA, [[13, 4], [3, 8]]], [COSA.HIELO, [[4, 4], [11, 10]]],
]);
const METAS_RELUCEN = [[12, 3], [3, 5], [10, 12]] as const;
const RITMO_BRILLO = 5200;
const DURA_BRILLO = 520;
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

/** Cuánto se come la orilla a lo largo de un lado, y dónde hay espuma. */
const ORILLA = [1, 1, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0];

/** El agua y la lava acaban en una orilla irregular donde no siguen en la casilla de al lado. */
function pintaOrilla(l: Lienzo, x: number, y: number, sigue: readonly boolean[], espuma: number, foto: number): void {
  const n = LADO - 1;
  // Derecha, abajo, izquierda y arriba.
  const sitio = [
    (k: number, d: number) => [n - d, k], (k: number, d: number) => [k, n - d],
    (k: number, d: number) => [d, k], (k: number, d: number) => [k, d],
  ] as const;
  sitio.forEach((en, lado) => {
    if (sigue[lado]) return;
    for (let k = 0; k < LADO; k++) {
      // En las esquinas de fuera se redondea.
      const esquina = Math.max(k < 3 && !sigue[lado % 2 ? 2 : 3] ? 3 - k : 0, k > 12 && !sigue[lado % 2 ? 0 : 1] ? k - 12 : 0);
      const come = Math.max(ORILLA[(k + lado * 5) % LADO]!, esquina);
      for (let d = 0; d < come; d++) { const [i, j] = en(k, d); l.punto(x + i!, y + j!, NEGRO); }
      if ((k * 3 + foto * 5 + lado) % 7 < 5) { const [i, j] = en(k, come); l.punto(x + i!, y + j!, espuma); }
    }
  });
}

/** Donde no hay más muro encima, el muro termina en almenas. */
function pintaAlmenas(l: Lienzo, x: number, y: number): void {
  for (const a of [5, 13]) l.caja(x + a, y, 3, 3, NEGRO);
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

  // Qué hay en cada casilla que siga en las de al lado. Lo que se está moviendo va por libre.
  const reloj = d.t ?? 0;
  const firmes = new Set<number>();
  for (const i of indices) {
    const [mx, my] = mueve?.(i) ?? [0, 0];
    if (mx || my) continue;
    const c = v.pos[i]!;
    firmes.add(v.tipo[i]! * 256 + c);
    // La hierba no asoma por los huecos de lo que tiene encima. El puntito de la esquina se queda.
    const esquina = l.px[(oy + Math.floor(c / v.ancho) * LADO) * l.ancho + ox + (c % v.ancho) * LADO]!;
    l.caja(ox + (c % v.ancho) * LADO, oy + Math.floor(c / v.ancho) * LADO, LADO, LADO, NEGRO);
    l.punto(ox + (c % v.ancho) * LADO, oy + Math.floor(c / v.ancho) * LADO, esquina);
  }
  const metas = new Set(v.reglas.filter((r) => r.objeto === palabraProp(PROP.META)).map((r) => r.sujeto));
  const vecinos = (t: number, c: number): boolean[] => {
    const cx = c % v.ancho;
    // Más allá del tablero se supone que sigue: así no se dibuja una orilla contra el marco.
    return [cx === v.ancho - 1 || firmes.has(t * 256 + c + 1), c + v.ancho >= v.ancho * v.alto || firmes.has(t * 256 + c + v.ancho),
      cx === 0 || firmes.has(t * 256 + c - 1), c < v.ancho || firmes.has(t * 256 + c - v.ancho)];
  };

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
      if (!tus.has(t) && TIENE_REVES.has(t)) espejo = suerte(i, t) < 0.5;
      const pestanea = d.t !== undefined && (reloj + suerte(i, t) * 4700) % 4700 < 150;
      const gesto = d.fiesta ? 'contento' : tus.has(t) ? d.gestoTu?.(i) : pestanea ? 'parpadea' : undefined;
      if (gesto) dibujo = gestoDe(t, gesto) ?? dibujo;
    }
    const fundido = d.funde?.(i);
    const talla = d.talla?.(i);
    if (fundido) {
      // Con la trama, unos píxeles son ya del dibujo nuevo y otros todavía del viejo.
      const esc = { bobo, espejo };
      if (fundido.de) l.dibujaTramado(fundido.de, x, y, (i2, j2) => trama(i2, j2) >= fundido.f, { bobo });
      l.dibujaTramado(dibujo, x, y, (i2, j2) => trama(i2, j2) < fundido.f, esc);
      if (fundido.f < 0.9) continue;
    } else if (talla) l.dibujaEstirado(dibujo, x + Math.round((LADO - talla[0]) / 2), y + LADO - talla[1], talla[0], talla[1], { bobo, espejo });
    else l.dibuja(dibujo, x, y, { bobo, espejo });
    if (t === COSA.AGUA || t === COSA.LAVA) pintaOrilla(l, x, y, vecinos(t, c), t === COSA.AGUA ? CIAN + BRILLO : AMARILLO + BRILLO, foto);
    else if (t === COSA.MURO && !vecinos(t, c)[3]) pintaAlmenas(l, x, y);
    // La meta reluce más a menudo: es a donde hay que ir.
    const puntos = RELUCE.get(t) ?? (metas.has(t) && !esPalabra(t) ? METAS_RELUCEN : undefined);
    if (puntos && d.t !== undefined && !fundido) {
      const ritmo = metas.has(t) ? RITMO_BRILLO / 2.5 : RITMO_BRILLO;
      const fase = reloj + suerte(i, 11) * ritmo;
      const [px, py] = puntos[Math.floor(fase / ritmo) % puntos.length]!;
      cruz(l, x + px, y + py, destello((fase % ritmo) / DURA_BRILLO), BLANCO + BRILLO);
    }
    if (esPalabra(t)) pintaCaja(l, x, y, activas.has(c) ? BLANCO + BRILLO : null);
  }
}

export const vistaDe = (m: Motor): Vista => ({ ancho: m.ancho, alto: m.alto, tipo: m.tipo, pos: m.pos, reglas: m.reglas() });
