// Pone orden en un nivel sin tocar el acertijo. La evolución deja los tableros apretados y llenos de
// palabras que solo hacen bulto, y cuesta leerlos. Aquí esas palabras se cambian por muros y cajas de
// verdad, con su regla escrita en un borde; las reglas que nadie puede tocar se llevan a los bordes, y se
// busca algo más de sitio y unos muros con más intención.
//
// Cada cambio se comprueba con el mapa completo del nivel: tiene que seguir necesitando las mismas ideas
// y ser igual de difícil. Si no, no se hace.

import type { Azar } from '../azar.ts';
import { esencia } from '../esencia.ts';
import { MUERTO, Motor, S_REGLAS } from '../motor.ts';
import { COSA, PROP, TXT_ES, TXT_NOMBRE, esPalabra, palabraDe, palabraProp } from '../palabras.ts';
import { pasosDe } from '../resolutor.ts';
import { NADA, casillasCon, conFila, copia, estadoDe, gira, sinFila, sitiosFijos, type Boceto } from './boceto.ts';
import { MAX_TABLEROS, type Juez } from './forja.ts';
import { escribeIdeas } from './formato.ts';
import type { Ficha } from './ideas.ts';

// Señales que se le suman a una palabra, y que viajan con ella cuando se cambia de sitio.
/** Hace algo en la solución. */
const SIRVE = 256;
/** Se va a cambiar por otra cosa. */
const FUERA = 512;
const sinSenal = (t: number): number => (t < 0 ? t : t & 255);
const limpio = (b: Boceto): Boceto => ({ ...b, casilla: b.casilla.map(sinSenal) });

/** Señala las palabras que forman parte de alguna regla de algo que esté en el tablero, al resolverlo. */
function senala(b: Boceto, ficha: Ficha): Boceto {
  const estado = estadoDe(b);
  const n = estado.length / 2;
  const m = new Motor(b.ancho, b.alto, n);
  const pasos = pasosDe(m, estado, ficha.jugadas);
  const sirve = new Uint8Array(n);
  const mira = (): void => {
    const hay = new Uint8Array(TXT_NOMBRE);
    const quien = new Int16Array(m.celdas).fill(-1);
    for (let i = 0; i < n; i++) {
      if (m.pos[i] === MUERTO) continue;
      if (esPalabra(m.tipo[i]!)) quien[m.pos[i]!] = i;
      else hay[m.tipo[i]!] = 1;
    }
    for (const r of m.reglas()) if (hay[r.sujeto]) for (const c of r.celdas) sirve[quien[c]!] = 1;
  };
  m.carga(estado);
  mira();
  for (const p of pasos) {
    m.paso(p);
    if (m.sucesos & S_REGLAS) mira();
  }
  const s = copia(b);
  sirve.forEach((v, i) => { if (v) s.casilla[estado[n + i]!]! |= SIRVE; });
  return s;
}

/** Lo que se sabe de un tablero sin jugarlo. */
interface Plano {
  /** Reglas escritas donde nadie las puede tocar. */
  fijas: { sujeto: number; objeto: number; celdas: number[]; util: boolean }[];
  /** Cosas que son DURO y nada más, para siempre, y que tienen pinta de muro. */
  solidos: Set<number>;
  desorden: number;
}

const DURO = 1 << PROP.DURO;

/**
 * Lo que puede hacer de muro cuando es DURO. Una fila de setas o de charcos tiene su gracia; una de Bobos, de
 * banderas o de llaves solo confunde, porque parecen otra cosa.
 */
const HACEN_DE_MURO = new Set<number>([
  COSA.MURO, COSA.VALLA, COSA.ROCA, COSA.CAJA, COSA.AGUA, COSA.HOYO, COSA.FUEGO, COSA.PINCHO, COSA.FLOR,
]);

/** Mira un tablero con sus señales y dice cómo está de desordenado. */
function examina(b: Boceto): Plano {
  const { ancho: w, alto: h, casilla } = b;
  const estado = estadoDe(limpio(b));
  const n = estado.length / 2;
  const suelta = new Uint8Array(w * h);
  for (const i of esencia(w, h, estado).quienes) suelta[estado[n + i]!] = 1;
  const m = new Motor(w, h, n);
  m.carga(estado);
  const hay = new Set<number>();
  for (const t of casilla) if (t >= 0 && t < TXT_NOMBRE) hay.add(t);

  const fijas: Plano['fijas'] = [];
  /** Qué frase activa pasa por cada casilla: sirve para no llamar amontonadas a las palabras de una misma frase. */
  const frases = Array.from({ length: w * h }, () => [] as number[]);
  const enFija = new Uint8Array(w * h);
  m.reglas().forEach((r, k) => {
    for (const c of r.celdas) frases[c]!.push(k);
    if (r.celdas.some((c) => suelta[c])) return;
    fijas.push({ ...r, util: hay.has(r.sujeto) || r.celdas.every((c) => casilla[c]! & SIRVE) });
    for (const c of r.celdas) enFija[c] = 1;
  });
  const solidos = new Set<number>();
  for (const t of hay) if (HACEN_DE_MURO.has(t) && m.props[t] === DURO && m.transforma[t] === -1 && fijas.some((r) => r.sujeto === t)) solidos.add(t);

  let v = 0;
  // Palabras. Las que no hacen nada en la solución pueden despistar, y una tiene su gracia; más, no.
  let sobran = 0;
  for (let c = 0; c < w * h; c++) {
    const t = casilla[c]!;
    if (!esPalabra(t)) continue;
    if (enFija[c]) continue;
    if (t & SIRVE) v += 1;
    else sobran++;
  }
  v += sobran ? 1.6 + 2.8 * (sobran - 1) : 0;
  // Las reglas fijas, mejor tumbadas y arrimadas a una esquina.
  for (const r of fijas) {
    const [a, z] = [r.celdas[0]!, r.celdas[r.celdas.length - 1]!];
    const esquina = (c: number): boolean => (c % w === 0 || c % w === w - 1) && (c < w || c >= w * (h - 1));
    v += r.util ? 1.3 : 5;
    if (z - a >= w) v += 0.25;
    if (!esquina(a) && !esquina(z)) v += 0.4;
  }

  // Hasta dónde se puede llegar, apartando lo que se pueda. El suelo de fuera no da aire: es sitio perdido.
  const solido = (x: number, y: number): boolean => { const t = casilla[y * w + x]!; return t >= 0 && t < TXT_NOMBRE && solidos.has(t); };
  const dentro = new Uint8Array(w * h);
  const cola: number[] = [];
  const entra = (c: number): void => { if (!dentro[c] && !(casilla[c]! >= 0 && solidos.has(casilla[c]!)) && !(esPalabra(casilla[c]!) && !suelta[c])) { dentro[c] = 1; cola.push(c); } };
  for (let c = 0; c < w * h; c++) { const q = casilla[c]!; if (q >= 0 && q < TXT_NOMBRE && m.props[q]! & (1 << PROP.TU)) entra(c); }
  for (const c of cola) {
    if (c % w > 0) entra(c - 1);
    if (c % w < w - 1) entra(c + 1);
    if (c >= w) entra(c - w);
    if (c < w * (h - 1)) entra(c + w);
  }

  // Lo que está pegado a otra cosa cuesta más de leer.
  let suelo = 0;
  let perdido = 0;
  let muros = 0;
  for (let c = 0; c < w * h; c++) {
    const t = casilla[c]!;
    if (t === NADA) { if (dentro[c]) suelo++; else perdido++; continue; }
    const x = c % w;
    const y = (c - x) / w;
    if (solido(x, y)) { muros++; continue; }
    for (const d of [x < w - 1 ? c + 1 : -1, y < h - 1 ? c + w : -1]) {
      const u = d < 0 ? NADA : casilla[d]!;
      if (u === NADA || solidos.has(u)) continue;
      const palabras = (esPalabra(t) ? 1 : 0) + (esPalabra(u) ? 1 : 0);
      if (palabras === 2 && frases[c]!.some((k) => frases[d]!.includes(k))) continue;
      v += palabras === 2 ? (enFija[c] && enFija[d] ? 0.12 : 0.5) : palabras ? 0.2 : 0.1;
    }
  }
  const aire = suelo / Math.max(1, w * h - muros - perdido);
  v += 14 * Math.max(0, 0.6 - aire) + 0.25 * perdido;

  // Cosas que no son muros, y cuántas clases distintas hay.
  const clases = new Set<number>();
  for (const t of casilla) if (t > COSA.BOBO && t < TXT_NOMBRE && !solidos.has(t)) { v += 0.45; clases.add(t); }
  v += 0.3 * clases.size + 0.5 * Math.max(0, solidos.size - 1);

  // Muros: ni sueltos ni puestos a voleo. Unos cuantos con simetría le dan forma al sitio, y hasta se agradecen.
  const solos = [0, 0, 0];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!solido(x, y)) continue;
      const lado = (i: number, j: number): boolean => i < 0 || j < 0 || i >= w || j >= h || solido(i, j);
      if (!lado(x - 1, y) && !lado(x + 1, y) && !lado(x, y - 1) && !lado(x, y + 1)) v += 0.5;
      if (!solido(w - 1 - x, y)) solos[0]!++;
      if (!solido(x, h - 1 - y)) solos[1]!++;
      if (!solido(w - 1 - x, h - 1 - y)) solos[2]!++;
    }
  }
  const sinPareja = Math.min(...solos);
  const conPareja = muros - sinPareja;
  v += 0.32 * sinPareja + 0.22 * Math.max(0, conPareja - 10) - 0.12 * Math.min(10, conPareja);

  // El tamaño: ni apretado ni enorme, y más alto que ancho, como el móvil.
  const celdas = w * h;
  v += 0.12 * Math.max(0, 42 - celdas) + 0.1 * Math.max(0, celdas - 63) + 4 * (Math.max(0, w - 9) + Math.max(0, h - 10)) + 0.5 * Math.max(0, w - h);
  return { fijas, solidos, desorden: v };
}

/** Cuánto se consiente empeorar al principio. */
const MANGA = 2;

const MUROS = [COSA.MURO, COSA.VALLA] as const;
const BULTOS = [COSA.ROCA, COSA.CAJA] as const;

/**
 * Busca una cosa que pueda hacer de muro (o de bulto que se empuja) sin meterse en el acertijo: nadie la
 * nombra en una palabra suelta, y no es nada más que eso. Si le falta la regla, la escribe en un borde.
 */
function conMaterial(az: Azar, b: Boceto, prop: number): { b: Boceto; cosa: number } | null {
  const p = examina(b);
  const lista = prop === PROP.DURO ? MUROS : BULTOS;
  const fijas = new Set(p.fijas.flatMap((r) => r.celdas));
  const libres = lista.filter((cosa) => !p.fijas.some((r) => r.sujeto === cosa && r.objeto !== palabraProp(prop))
    && !b.casilla.some((t, c) => sinSenal(t) === palabraDe(cosa) && !fijas.has(c) && !(t & FUERA)));
  const puesta = libres.find((cosa) => p.fijas.some((r) => r.sujeto === cosa));
  if (puesta !== undefined) return { b, cosa: puesta };
  const nuevas = libres.filter((x) => !b.casilla.includes(x));
  if (!nuevas.length) return null;
  const cosa = nuevas[0]!;
  // Lo que sobre de la fila nueva se rellena de muro. Si lo que se busca es un bulto, el muro hace falta antes.
  const muro = prop === PROP.DURO ? { b, cosa } : conMaterial(az, b, PROP.DURO);
  const s = muro && escribeEnBorde(az, muro.b, [palabraDe(cosa), TXT_ES, palabraProp(prop)], muro.cosa);
  return s && { b: s, cosa };
}

/**
 * Escribe una frase donde nadie la podrá tocar. Si hace falta, añade una fila o una columna; rellena de
 * muro, porque una fila vacía abriría tantos caminos que el nivel sería otro.
 */
function escribeEnBorde(az: Azar, b: Boceto, frase: readonly number[], muro: number): Boceto | null {
  const sitios = az.porciento(50) ? sitiosFijos(limpio(b), frase.length) : [];
  if (sitios.length) {
    const s = copia(b);
    az.uno(sitios).forEach((c, i) => { s.casilla[c] = frase[i]! | SIRVE; });
    return s;
  }
  const vuelta = b.ancho < frase.length || az.porciento(b.ancho > b.alto ? 15 : 35);
  const g = vuelta ? gira(b) : b;
  if (g.ancho < frase.length) return null;
  const y = az.porciento(50) ? 0 : g.alto;
  const s = conFila(g, y);
  const x = az.uno([0, g.ancho - frase.length]);
  for (let i = 0; i < g.ancho; i++) s.casilla[y * g.ancho + i] = i >= x && i < x + frase.length ? frase[i - x]! | SIRVE : muro;
  return vuelta ? gira(s) : s;
}

/** Un cambio al azar. Null si no se puede. */
function propone(az: Azar, b: Boceto, p: Plano): Boceto | null {
  const { ancho: w, alto: h } = b;
  const s = copia(b);
  const fijas = new Set(p.fijas.flatMap((r) => r.celdas));
  const suelo = casillasCon(b, (t) => t === NADA);
  const esMuro = (t: number): boolean => t >= 0 && t < TXT_NOMBRE && p.solidos.has(t);
  const que = az.hasta(100);
  if (que < 30) {
    // Una palabra, por una caja, por un muro o por suelo. Sobre todo, las que no hacen nada.
    const todas = casillasCon(b, (t) => esPalabra(t)).filter((c) => !fijas.has(c));
    const sobran = todas.filter((c) => !(b.casilla[c]! & SIRVE));
    const de = sobran.length && az.porciento(88) ? sobran : todas;
    if (!de.length) return null;
    const cuales = sobran.length > 1 && az.porciento(35) ? az.baraja([...sobran]).slice(0, az.entre(2, 5)) : [az.uno(de)];
    const en = az.hasta(100);
    if (en < 20) { for (const c of cuales) s.casilla[c] = NADA; return s; }
    for (const c of cuales) s.casilla[c]! |= FUERA;
    const m = conMaterial(az, s, en < 55 ? PROP.DURO : PROP.EMPUJA); // puede agrandar el tablero
    return m && { ...m.b, casilla: m.b.casilla.map((t) => (t >= 0 && t & FUERA ? m.cosa : t)) };
  }
  if (que < 48) {
    // Una cosa menos, o un bulto que se queda en muro. También se abren huecos en los muros.
    const cosas = casillasCon(b, (t) => t > COSA.BOBO && t < TXT_NOMBRE);
    if (!cosas.length) return null;
    const c = az.uno(cosas);
    const muro = [...p.solidos][0];
    s.casilla[c] = !esMuro(b.casilla[c]!) && muro !== undefined && az.porciento(35) ? muro : NADA;
    if (esMuro(b.casilla[c]!) && az.porciento(45)) {
      // De un golpe, todo el tramo de muro.
      const paso = az.porciento(50) ? 1 : w;
      const enLinea = (d: number): boolean => d >= 0 && d < w * h && (paso === w || Math.floor(d / w) === Math.floor(c / w)) && esMuro(b.casilla[d]!);
      for (const q of [paso, -paso]) for (let d = c + q; enLinea(d) && az.porciento(80); d += q) s.casilla[d] = NADA;
    }
    return s;
  }
  if (que < 54) {
    // Un muro más: el reflejo de otro, o pegado a otro.
    const muros = casillasCon(b, esMuro);
    if (!muros.length || !suelo.length) return null;
    const c = az.uno(muros);
    const [x, y] = [c % w, Math.floor(c / w)];
    const sitios = [y * w + w - 1 - x, (h - 1 - y) * w + x, (h - 1 - y) * w + w - 1 - x,
      ...(x > 0 ? [c - 1] : []), ...(x < w - 1 ? [c + 1] : []), ...(y > 0 ? [c - w] : []), ...(y < h - 1 ? [c + w] : [])].filter((d) => b.casilla[d] === NADA);
    if (!sitios.length) return null;
    s.casilla[az.uno(sitios)] = b.casilla[c]!;
    return s;
  }
  if (que < 72) {
    // Una pieza, un poco más allá.
    const piezas = casillasCon(b, (t) => t !== NADA).filter((c) => !fijas.has(c) && (!esMuro(b.casilla[c]!) || az.porciento(25)));
    if (!piezas.length) return null;
    const c = az.uno(piezas);
    const cerca = suelo.filter((d) => Math.abs((d % w) - (c % w)) + Math.abs(Math.floor(d / w) - Math.floor(c / w)) <= (az.porciento(75) ? 2 : 5));
    if (!cerca.length) return null;
    s.casilla[az.uno(cerca)] = b.casilla[c]!;
    s.casilla[c] = NADA;
    return s;
  }
  if (que < 80) {
    // Una fila o una columna más: por dentro, vacía; por fuera, a veces de muro.
    const vuelta = az.porciento(50);
    const g = vuelta ? gira(b) : b;
    const y = az.hasta(g.alto + 1);
    const r = conFila(g, y);
    const muro = [...p.solidos][0];
    if (muro !== undefined && az.porciento(50)) for (let x = 0; x < g.ancho; x++) if (az.porciento(y === 0 || y === g.alto ? 90 : 50)) r.casilla[y * g.ancho + x] = muro;
    return vuelta ? gira(r) : r;
  }
  if (que < 84) {
    const vuelta = az.porciento(50);
    const g = vuelta ? gira(b) : b;
    const lisas = Array.from({ length: g.alto }, (_, y) => y).filter((y) => g.casilla.subarray(y * g.ancho, (y + 1) * g.ancho).every((t) => t === NADA || esMuro(t)));
    if (!lisas.length || g.alto <= 4) return null;
    const r = sinFila(g, az.uno(lisas));
    return vuelta ? gira(r) : r;
  }
  if (que < 93) {
    // Una de las reglas fijas, a otro borde. O fuera, si es que no hacía falta.
    if (!p.fijas.length) return null;
    const r = az.uno(p.fijas);
    const frase = r.celdas.map((c) => sinSenal(b.casilla[c]!));
    const muro = [...p.solidos].find((t) => t !== r.sujeto) ?? (r.objeto === palabraProp(PROP.DURO) ? r.sujeto : undefined);
    const queda = muro !== undefined && az.porciento(60) ? muro : NADA;
    for (const c of r.celdas) if (!p.fijas.some((q) => q !== r && q.celdas.includes(c))) s.casilla[c] = queda;
    return az.porciento(12) || muro === undefined ? s : escribeEnBorde(az, s, frase, muro);
  }
  if (que < 98) {
    // Los muros, con simetría: a cada uno que no tenga pareja, o se le pone o se quita.
    const [ex, ey] = az.uno([[true, false], [false, true], [true, true]] as const);
    const pon = az.porciento(60);
    let cambia = false;
    for (const c of casillasCon(b, esMuro)) {
      const [x, y] = [c % w, Math.floor(c / w)];
      const d = (ey ? h - 1 - y : y) * w + (ex ? w - 1 - x : x);
      if (esMuro(b.casilla[d]!) || (pon && b.casilla[d] !== NADA)) continue;
      if (pon) s.casilla[d] = b.casilla[c]!;
      else s.casilla[c] = NADA;
      cambia = true;
    }
    return cambia ? s : null;
  }
  return gira(b);
}

/** Lo desordenado que está un nivel: cuanto más, más cuesta entenderlo de un vistazo. */
export const desorden = (b: Boceto, ficha: Ficha): number => examina(senala(b, ficha)).desorden;

/** Cuántas palabras no hacen nada en la solución. Una o dos despistan, y tiene su gracia; más, estorban. */
export const sobrantes = (b: Boceto, ficha: Ficha): number => senala(b, ficha).casilla.filter((t) => esPalabra(t) && !(t & SIRVE)).length;

export interface Encargo {
  /** Veces que se comprueba un cambio con el mapa completo. */
  intentos: number;
  /** Entre qué durezas tiene que quedarse. */
  menos: number;
  mas: number;
  /** Tableros que se pueden mirar en total, para no tardar demasiado en un móvil. */
  presupuesto?: number;
}

export interface Ordenado { b: Boceto; ficha: Ficha; antes: number; ahora: number }

/** Pone orden en un nivel. Las ideas que hacen falta siguen siendo exactamente las mismas. */
export function ordena(juez: Juez, az: Azar, original: Boceto, ficha: Ficha, { intentos, menos, mas, presupuesto = Infinity }: Encargo): Ordenado {
  const ideas = escribeIdeas(ficha.ideas);
  const gastado = juez.gastado;
  let b = senala(original, ficha);
  let plano = examina(b);
  const antes = plano.desorden;
  let mejor = { b: original, ficha, v: antes };
  let vistos = 0;
  const tope = Math.min(MAX_TABLEROS, Math.max(2500, 3 * ficha.mirados)); // si se dispara, no merece la pena seguir
  for (let i = 0; vistos < intentos && i < 40 * intentos && juez.gastado - gastado < presupuesto; i++) {
    // Al principio se consienten cambios a peor, para no quedarse en el primer apaño.
    const queda = 1 - vistos / intentos;
    const manga = MANGA * queda * queda;
    const c = propone(az, b, plano);
    if (!c || c.ancho > 10 || c.alto > 10) continue;
    if (examina(c).desorden > plano.desorden + manga) continue;
    vistos++;
    const l = limpio(c);
    const f = juez.mira(l, tope);
    if (!f || f.parpadea || f.ruido > Math.max(1, ficha.ruido) || escribeIdeas(f.ideas) !== ideas || f.dureza < menos || f.dureza > mas) continue;
    const s = senala(l, f);
    const q = examina(s);
    if (q.desorden > plano.desorden + manga) continue;
    b = s;
    plano = q;
    if (q.desorden < mejor.v) mejor = { b: l, ficha: f, v: q.desorden };
  }
  return { b: mejor.b, ficha: mejor.ficha, antes, ahora: mejor.v };
}
