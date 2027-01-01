// La portada: la ilustración, el rótulo y cómo se reparten la pantalla. Como en una pantalla de carga de
// verdad, cada bloque de 8 × 8 tiene dos colores con el mismo brillo. Hay una prueba que lo vigila.

import { AMARILLO, BLANCO, BRILLO, MAGENTA, NEGRO, ROJO } from './colores.ts';
import { cruz, destello } from './efectos.ts';
import { Lienzo } from './lienzo.ts';
import { laminas } from './reflejo.ts';
import { entre, suerte, trama } from './trama.ts';

const LAMINAS = [184, 152, 120, 96, 64] as const;
const cache = new Map<number, Lienzo>();

/** Una tinta sobre negro por cada 8 × 8. La tinta amarilla corresponde al jugador. */
export function reflejo(lado: number): Lienzo {
  const copia = cache.get(lado);
  if (copia) return copia;
  const l = new Lienzo(lado, lado);
  const datos = laminas[lado]!.replace(/\s/g, '');
  let p = 0;
  for (let y = 0; y < lado; y += 8) for (let x = 0; x < lado; x += 8) {
    const color = 8 + Number(datos[p++]);
    for (let j = 0; j < 8; j++) {
      const bits = parseInt(datos.slice(p, p + 2), 16);
      p += 2;
      for (let i = 0; i < 8; i++) if (bits & (128 >> i)) l.punto(x + i, y + j, color);
    }
  }
  cache.set(lado, l);
  return l;
}

// ------------------------------------------------------------------ el rótulo

/** ¿Está el punto dentro de un rectángulo de esquinas redondas? */
const redondo = (x: number, y: number, x0: number, y0: number, w: number, h: number, r: number): boolean => {
  if (x < x0 || y < y0 || x >= x0 + w || y >= y0 + h) return false;
  const dx = Math.max(x0 + r - x - 0.5, x + 0.5 - (x0 + w - r), 0);
  const dy = Math.max(y0 + r - y - 0.5, y + 0.5 - (y0 + h - r), 0);
  return dx * dx + dy * dy <= r * r;
};

interface Ojo { x: number; y: number; r: number; pupila: number }
interface Rotulo { l: Lienzo; ojos: Ojo[]; /** El rectángulo de TÚ: ahí el papel es de color. */ tu: { x: number; y: number; w: number; h: number } }

/**
 * BOBO, con letras gordas. Las dos oes son los ojos de Bobo, uno más grande que el otro, y de la primera le
 * sale el mechón. Todo está pensado para la rejilla: el grosor rojo empieza en una fila de bloques nueva.
 */
function talla(grande: boolean): Rotulo {
  const paso = grande ? 40 : 28;
  const ancho = paso * 4;
  const cara = grande ? 40 : 24;
  const arriba = 8;
  const l = new Lienzo(ancho, arriba + cara + 8 + (grande ? 32 : 24));
  const w = paso - 2;
  const e = w / 38;
  const v = cara / 40;
  const B = (x: number, y: number): boolean => {
    const [a, b] = [x / e, y / v];
    const fuera = redondo(a, b, 0, 0, 35, 21, 8) || redondo(a, b, 0, 18, 38, 22, 9) || redondo(a, b, 0, 0, 16, 40, 3);
    return fuera && !redondo(a, b, 13, 8, 11, 6, 3) && !redondo(a, b, 13, 25, 13, 7, 3);
  };
  const O = (x: number, y: number): boolean => redondo(x / e, y / v, 0, 0, 38, 40, 17);
  const ojos: Ojo[] = [];
  [B, O, B, O].forEach((letra, k) => {
    const x0 = k * paso + 1;
    for (let y = 0; y < cara; y++) for (let x = 0; x < w; x++) {
      if (!letra(x, y)) continue;
      l.punto(x0 + x, arriba + y, AMARILLO + BRILLO);
      // El grosor: lo que asoma por debajo de cada letra, en rojo, y su última fila a medio punto.
      for (let j = 0; j < 7; j++) {
        const yy = arriba + y + 7 - j;
        if (yy >= arriba + cara && (yy < arriba + cara + 6 || (x + yy) % 2)) l.punto(x0 + x, yy, ROJO + BRILLO);
      }
    }
    // Un filo negro de luz arriba a la izquierda, como si fueran de plástico.
    const largo = Math.round(w * 0.36);
    const [lx, ly] = [x0 + Math.round(5 * e), arriba + Math.round(3 * v)];
    if (k % 2 === 0) {
      l.caja(lx, ly, largo, 1, NEGRO);
      l.caja(lx - 1, ly + 1, 1, Math.round(cara * 0.3), NEGRO);
    } else {
      const ojo = { x: x0 + w / 2, y: arriba + cara / 2, r: (k === 1 ? 12.5 : 9.5) * Math.min(e, v), pupila: Math.max(2, Math.round((k === 1 ? 8 : 6) * Math.min(e, v))) };
      ojos.push(ojo);
      for (let y = 0; y < cara; y++) for (let x = 0; x < w; x++) {
        if (Math.hypot(x0 + x + 0.5 - ojo.x, arriba + y + 0.5 - ojo.y) < ojo.r) l.punto(x0 + x, arriba + y, NEGRO);
      }
    }
  });
  // El mechón, en la fila de bloques de encima.
  const mx = Math.round(paso + w * 0.42);
  (grande ? ['.#####....', '...####...', '....####..', '....#####.', '....#####.', '...######.', '..########', '..########']
    : ['..........', '..........', '.####.....', '...###....', '....###...', '....####..', '...#####..', '..#######.'])
    .forEach((f, y) => [...f].forEach((c, x) => { if (c === '#') l.punto(mx + x - 1, y, AMARILLO + BRILLO); }));

  // ERES y la ficha de TÚ, igual que se leen en el tablero.
  const z = grande ? 2 : 1;
  const tu = grande ? { x: 96, y: 56, w: 40, h: 32 } : { x: 64, y: 40, w: 24, h: 16 };
  const base = grande ? tu.y + 12 : tu.y + 6;
  l.texto('ERES', tu.x - (grande ? 72 : 36), base, BLANCO + BRILLO, z);
  l.caja(tu.x, tu.y, tu.w, tu.h, MAGENTA + BRILLO);
  l.texto('TÚ', tu.x + Math.round((tu.w - 15 * z) / 2) + (grande ? 1 : 0), base, BLANCO + BRILLO, z);
  return { l, ojos, tu };
}

const ROTULOS = { grande: talla(true), pequeno: talla(false) };
export const rotulo = (grande: boolean): Lienzo => (grande ? ROTULOS.grande : ROTULOS.pequeno).l;

/** Los ojos del rótulo: se miran, te miran y pestañean. */
function pintaOjos(l: Lienzo, { ojos }: Rotulo, x: number, y: number, t: number): void {
  const k = t % 7400;
  const cerrados = k < 140 || (k > 3900 && k < 4040) || (k > 4180 && k < 4300);
  const [dx, dy] = k < 1700 ? [-0.3, 0.1] : k < 2700 ? [0.5, 0.15] : k < 3900 ? [0, 0.55] : k < 5600 ? [-0.5, -0.1] : [-0.3, 0.1];
  for (const o of ojos) {
    if (cerrados) {
      for (let j = Math.ceil(o.y - o.r); j < o.y + o.r; j++) for (let i = Math.ceil(o.x - o.r); i < o.x + o.r; i++) {
        const curva = o.y + (1 - ((i - o.x) / o.r) ** 2) * o.r * 0.35;
        l.punto(x + i, y + j, Math.abs(j - curva) < Math.max(0.9, o.r * 0.14) ? NEGRO : AMARILLO + BRILLO);
      }
      continue;
    }
    const sitio = o.r - o.pupila / 2 - 1;
    const [px, py] = [Math.round(o.x - o.pupila / 2 + dx! * sitio), Math.round(o.y - o.pupila / 2 + dy! * sitio)];
    for (let j = 0; j < o.pupila; j++) for (let i = 0; i < o.pupila; i++) {
      const pico = (i === 0 || i === o.pupila - 1) && (j === 0 || j === o.pupila - 1);
      if (!pico || o.pupila < 4) l.punto(x + px + i, y + py + j, AMARILLO + BRILLO);
    }
  }
}

// ------------------------------------------------------------------ el encuadre

export interface Encuadre {
  /** Lo que queda dentro del borde, en bloques enteros. */
  x: number; y: number; w: number; h: number;
  grande: boolean;
  /** La ilustración y su sitio. */
  lado: number; ax: number; ay: number;
  /** El rótulo y el aviso, que mide 144 × 16. */
  tx: number; ty: number; vx: number; vy: number;
}

const rejilla = (n: number): number => 8 * Math.floor(n / 8);
const AVISO = 144;

/**
 * La ilustración se apoya en el borde, como si la pantalla fuera su marco: de pie, abajo del todo, y el cielo
 * sigue por detrás del rótulo; tumbado, a la derecha. Nunca se estira: se escoge la lámina que quepa.
 */
export function encuadra(ancho: number, alto: number, margen = { arriba: 0, derecha: 0, abajo: 0, izquierda: 0 }): Encuadre {
  // La rejilla empieza en la esquina de la pantalla, no en la del marco.
  // Si el hueco es justo, cedemos unos píxeles de borde para que quepa el aviso.
  const eje = (inicio: number, fin: number) => {
    const min = rejilla(inicio + 7);
    const largo = Math.max(160, rejilla(fin) - min);
    const origen = Math.min(min, rejilla((inicio + fin - largo) / 2 + 4));
    return { origen, largo };
  };
  const { origen: izq, largo: fw } = eje(margen.izquierda, ancho - margen.derecha);
  const { origen: sup, largo: fh } = eje(margen.arriba, alto - margen.abajo);
  const tumbado = fw >= 272 && (fw >= fh * 1.24 || fh < 232);
  const cabe = (grande: boolean): number => {
    const r = rotulo(grande);
    const limite = tumbado ? Math.min(fh - 16, fw - 32 - Math.max(r.ancho, AVISO)) : Math.min(fw - 16, fh - 16 - r.alto - 16);
    return LAMINAS.find((n) => n <= limite) ?? 0;
  };
  // El rótulo grande solo si no obliga a empequeñecer la ilustración.
  const grande = (tumbado ? fw >= 360 : fw >= 176) && cabe(true) >= cabe(false);
  const lado = cabe(grande);
  const r = rotulo(grande);
  // El borde se ajusta para que la ilustración toque en los lados, sin pasarse de grueso ni quitar sitio.
  const necesita = tumbado ? [lado + Math.max(r.ancho, AVISO) + 16, Math.max(lado, r.alto + 16)] : [Math.max(lado, r.ancho, AVISO), lado + r.alto + 16];
  const borde = (total: number, pide: number, tope: number): number => entre(Math.floor((total - pide) / 2), 8, tope);
  const w = rejilla(fw - 2 * borde(fw, necesita[0]!, tumbado ? 16 : 24));
  const h = rejilla(fh - 2 * borde(fh, necesita[1]!, tumbado ? 24 : 16));
  const x = izq + rejilla((fw - w) / 2 + 4);
  const y = sup + rejilla((fh - h) / 2 + 4);
  if (tumbado) {
    const hueco = w - lado;
    const sobra = h - r.alto - 16;
    const ty = rejilla(sobra * 0.4);
    return {
      x, y, w, h, grande, lado, ax: w - lado, ay: h - lado,
      tx: rejilla((hueco - r.ancho) / 2 + 4), ty, vx: rejilla((hueco - AVISO) / 2 + 4), vy: ty + r.alto + rejilla(Math.min(24, sobra - ty)),
    };
  }
  const sobra = h - lado - r.alto - 16;
  const ty = rejilla(sobra * 0.36 + 4);
  return {
    x, y, w, h, grande, lado, ax: rejilla((w - lado) / 2), ay: h - lado,
    tx: rejilla((w - r.ancho) / 2), ty, vx: rejilla((w - AVISO) / 2), vy: ty + r.alto + rejilla((sobra - ty) * 0.45),
  };
}

// ------------------------------------------------------------------ el cuadro, que se mueve

/**
 * Los ojos de la ilustración, en partes de su lado: dónde están, cuánto miden y de qué color es el párpado, que
 * es un pelo más grande que el ojo para taparlo entero.
 */
export const PARPADOS = [
  { x: 0.2536, y: 0.252, rx: 0.097, ry: 0.096, color: AMARILLO + BRILLO, cada: 5300, en: 0 },
  { x: 0.4067, y: 0.2903, rx: 0.053, ry: 0.067, color: AMARILLO + BRILLO, cada: 5300, en: 0 },
  { x: 0.546, y: 0.798, rx: 0.034, ry: 0.039, color: BLANCO + BRILLO, cada: 4100, en: 1700 },
  { x: 0.455, y: 0.8055, rx: 0.046, ry: 0.058, color: BLANCO + BRILLO, cada: 4100, en: 1700 },
];

function pintaReflejo(l: Lienzo, e: Encuadre, color: number, t: number): void {
  const { lado } = e;
  const d = reflejo(lado);
  const [x0, y0] = [e.x + e.ax, e.y + e.ay];
  // La orilla del dibujo que no toca el borde de la tele se deshace en puntos.
  const suelta = { izquierda: e.ax > 0, derecha: e.ax + lado < e.w };
  const agua = Math.round(lado * 0.55);
  const tintas = new Uint8Array((lado / 8) ** 2);
  for (let i = 0; i < d.px.length; i++) if (d.px[i]) tintas[((Math.floor(i / lado) >> 3) * lado) / 8 + ((i % lado) >> 3)] = d.px[i]!;
  const tinta = (i: number, j: number): number => tintas[((j >> 3) * lado) / 8 + (i >> 3)]!;
  for (let j = 0; j < lado; j++) {
    // El agua tiembla: cada fila se mece un píxel, con la que tiene encima.
    const mece = j > agua ? Math.round(Math.sin(t / 420 + j / 3.1) * 0.5 + Math.sin(t / 1100 + j / 9) * 0.55) : 0;
    for (let i = 0; i < lado; i++) {
      const c = d.px[j * lado + i]!;
      if (!c) continue;
      // Las estrellas del dibujo tililan.
      if (c === BLANCO + BRILLO && j < lado * 0.26 && i < lado * 0.58 && suerte((i >> 3) + 50, (j >> 3) + Math.floor(t / 260)) < 0.08) continue;
      const flota = j > agua && (c === 13 || ((c === BLANCO + BRILLO || c === ROJO + BRILLO) && i > lado * 0.24 && i < lado * 0.66));
      const ii = flota ? i + mece : i;
      // Solo si no se mete en un bloque que tiene otra tinta.
      if (ii < 0 || ii >= lado || tinta(ii, j) !== c) continue;
      const orilla = Math.min(suelta.izquierda ? ii / 20 : 1, suelta.derecha ? (lado - 1 - ii) / 20 : 1);
      if (orilla < 1 && trama(ii, j) > orilla) continue;
      l.punto(x0 + ii, y0 + j, c === AMARILLO + BRILLO ? color : c);
    }
  }
  for (const o of PARPADOS) {
    const k = (t + o.en) % o.cada;
    if (k > 150 && !(k > 290 && k < 400)) continue;
    const [cx, cy, rx, ry] = [o.x * lado, o.y * lado, o.rx * lado, o.ry * lado];
    for (let j = Math.floor(cy - ry); j <= cy + ry; j++) for (let i = Math.floor(cx - rx); i <= cx + rx; i++) {
      if (((i + 0.5 - cx) / rx) ** 2 + ((j + 0.5 - cy) / ry) ** 2 > 1) continue;
      // Los bloques que caen enteros dentro del ojo no tienen tinta: esos también se pueden pintar.
      if (tinta(i, j) && tinta(i, j) !== o.color) continue;
      const curva = cy + (1 - ((i - cx) / rx) ** 2) * ry * 0.3;
      l.punto(x0 + i, y0 + j, Math.abs(j - curva) < Math.max(0.8, lado / 120) ? NEGRO : o.color === AMARILLO + BRILLO ? color : o.color);
    }
  }
}

/** El cielo sigue hasta arriba: estrellas que tililan y, de tarde en tarde, una fugaz. */
function pintaCielo(l: Lienzo, e: Encuadre, t: number): void {
  const zona = { w: e.w, h: e.ax + e.lado < e.w || e.ax === 0 || e.ay > e.h / 3 ? e.ay : e.h };
  const r = rotulo(e.grande);
  // Nada de estrellas encima de las letras.
  const tapa = (i: number, j: number) => (i > e.tx - 5 && i < e.tx + r.ancho + 5 && j > e.ty - 5 && j < e.ty + r.alto + 5)
    || (i > e.vx - 5 && i < e.vx + AVISO + 5 && j > e.vy - 5 && j < e.vy + 21)
    || (i > e.ax - 4 && i < e.ax + e.lado + 4 && j > e.ay - 3);
  const cuantas = Math.round((zona.w * zona.h) / 620);
  for (let k = 0; k < cuantas; k++) {
    const i = 4 + Math.floor(suerte(k, 1) * (zona.w - 8));
    const j = 4 + Math.floor(suerte(k, 2) * (zona.h - 8));
    if (tapa(i, j)) continue;
    const late = (t + suerte(k, 3) * 6000) % 6000;
    if (k % 6 === 0) cruz(l, e.x + i, e.y + j, late < 500 ? destello(late / 500) : 1, BLANCO + BRILLO);
    else if (late > 300) l.punto(e.x + i, e.y + j, BLANCO + BRILLO);
  }
  const ronda = Math.floor(t / 7000);
  const f = (t % 7000) / 620;
  if (f < 1) {
    const sx = zona.w * (0.35 + 0.6 * suerte(ronda, 5));
    const sy = zona.h * 0.5 * suerte(ronda, 6);
    for (let q = 0; q < 16; q++) {
      const i = Math.round(sx - f * 70 + q * 1.6);
      const j = Math.round(sy + f * 34 - q * 0.8);
      if (i > 1 && j > 1 && i < zona.w - 1 && j < zona.h - 1 && !tapa(i, j) && trama(i, j) > q / 16) l.punto(e.x + i, e.y + j, BLANCO + BRILLO);
    }
  }
}

/**
 * Como se cargaba una pantalla en un Spectrum: primero los píxeles, en blanco y negro y por tercios, con las
 * filas salteadas; y al final los colores, bloque a bloque. `f` va de 0 a 1.
 */
export function carga(l: Lienzo, e: Encuadre, f: number): void {
  const filas = e.h / 8;
  const tercio = Math.ceil(filas / 3);
  const puntos = entre((f - 0.16) / 0.5);
  const colores = entre((f - 0.68) / 0.26) * filas * (e.w / 8);
  const { tu } = e.grande ? ROTULOS.grande : ROTULOS.pequeno;
  for (let j = 0; j < e.h; j++) {
    const fila = j >> 3;
    const t = Math.floor(fila / tercio);
    const suyas = Math.min(tercio, filas - t * tercio);
    const turno = t * tercio * 8 + (j & 7) * suyas + (fila - t * tercio);
    const ha = turno < puntos * e.h;
    for (let i = 0; i < e.w; i++) {
      const k = (e.y + j) * l.ancho + e.x + i;
      if (!l.px[k]) continue;
      if (!ha) { l.px[k] = NEGRO; continue; }
      if (fila * (e.w / 8) + (i >> 3) < colores) continue;
      // Sin color, el papel de TÚ es negro como el resto.
      const [a, b] = [i - e.tx - tu.x, j - e.ty - tu.y];
      const papel = a >= 0 && b >= 0 && a < tu.w && b < tu.h && l.px[k] === MAGENTA + BRILLO;
      l.px[k] = papel ? NEGRO : BLANCO + BRILLO;
    }
  }
}

/** Dibuja la portada entera dentro del borde. `cargado` es -1 si aún no se ha tocado. */
export function portada(l: Lienzo, e: Encuadre, color: number, t: number, cargado: number, pulso: boolean): void {
  l.caja(e.x, e.y, e.w, e.h, NEGRO);
  pintaCielo(l, e, t);
  if (e.lado) pintaReflejo(l, e, color, t);
  const r = e.grande ? ROTULOS.grande : ROTULOS.pequeno;
  l.caja(e.x + e.tx, e.y + e.ty, r.l.ancho, r.l.alto, NEGRO);
  for (let j = 0; j < r.l.alto; j++) for (let i = 0; i < r.l.ancho; i++) {
    const c = r.l.px[j * r.l.ancho + i]!;
    if (c) l.punto(e.x + e.tx + i, e.y + e.ty + j, c);
  }
  pintaOjos(l, r, e.x + e.tx, e.y + e.ty, t);
  const [vx, vy] = [e.x + e.vx, e.y + e.vy];
  if (cargado >= 0) {
    carga(l, e, cargado);
    l.centrado(cargado < 0.16 ? 'PROGRAMA: BOBO' : 'CARGANDO...', vx + AVISO / 2, vy + 5, BLANCO + BRILLO);
  } else {
    l.caja(vx, vy, AVISO, 16, pulso ? AMARILLO + BRILLO : NEGRO);
    l.centrado('TOCA PARA EMPEZAR', vx + AVISO / 2, vy + 5, pulso ? NEGRO : AMARILLO + BRILLO);
  }
}
