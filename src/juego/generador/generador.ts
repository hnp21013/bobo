// Generador de niveles infinitos. `genera(dificultad, número)` da siempre el mismo nivel para los
// mismos datos, en cualquier aparato: así dos hermanos pueden hablar del "nivel 12 de FÁCIL".

import { Azar } from '../azar.ts';
import { Motor } from '../motor.ts';
import type { Nivel } from '../nivel.ts';
import { Resolutor } from '../resolutor.ts';
import { TEMAS, type Tema } from '../temas.ts';
import { NoCabe } from './obra.ts';
import { construye, type Candado, type Meta, type Obrado, type Plan } from './recetas.ts';
import { SEMILLAS } from './semillas.ts';
import { mideSolucion, type Medida } from './medida.ts';

export interface Dificultad {
  id: string;
  nombre: string;
  /** Una línea para el menú. */
  lema: string;
  /** Entre cuántos puntos de dificultad deben quedar los niveles. */
  minimo: number;
  maximo: number;
  /** De cuántos niveles válidos se elige: el más fácil al principio, los más difíciles después. */
  candidatos: number;
  /** Niveles que tarda en llegar a su dificultad normal. */
  rampa: number;
  tamanos: readonly (readonly [number, number])[];
  recetas: readonly Receta[];
  /** Tableros que se exploran como mucho buscando atajos. */
  maxNodos: number;
}

interface Receta {
  meta: Meta;
  candados: Candado[];
  lejos?: readonly [number, number];
  estorbos?: readonly [number, number];
  senuelos?: readonly [number, number];
  /** Va de pasear y leer, no de empujar: no se le pide un mínimo de dificultad. */
  tranquila?: boolean;
}

const r = (meta: Meta, ...candados: Candado[]): Receta => ({ meta, candados });
const con = (receta: Receta, mas: Partial<Receta>): Receta => ({ ...receta, ...mas });

export const DIFICULTADES: readonly Dificultad[] = [
  {
    id: 'facilisimo', nombre: 'FACILÍSIMO', lema: 'UNA SOLA IDEA Y POCOS PASOS',
    minimo: 0, maximo: 80, candidatos: 8, rampa: 40, maxNodos: 1200,
    tamanos: [[7, 7], [8, 7], [7, 8], [8, 8]],
    // En este orden aparecen en los primeros niveles; después se barajan.
    recetas: [
      con(r('directa'), { estorbos: [5, 9], tranquila: true }), r('directa', 'apartar'), r('incompleta'), r('directa', 'romper'),
      con(r('lectura'), { estorbos: [0, 4], tranquila: true }), r('directa', 'isla'), r('directa', 'malo'), r('directa', 'llave'),
      r('bobo'), r('directa', 'puente'),
    ],
  },
  {
    id: 'facil', nombre: 'FÁCIL', lema: 'PALABRAS QUE CAMBIAN COSAS',
    minimo: 38, maximo: 120, candidatos: 7, rampa: 50, maxNodos: 1500,
    tamanos: [[8, 8], [9, 8], [8, 9], [9, 9]],
    recetas: [
      con(r('incompleta'), { lejos: [0, 1], estorbos: [2, 6] }), r('directa', 'romper'), r('directa', 'puente'), r('otra'),
      r('directa', 'llave'), r('magia'), r('directa', 'apartar'), r('directa', 'malo'), r('prop'), r('directa', 'flor'),
      r('boboY'), r('directa', 'empuja'), r('directa', 'isla'), r('directa', 'otro'), con(r('lectura'), { estorbos: [5, 9], tranquila: true }),
    ],
  },
  {
    id: 'normal', nombre: 'NORMAL', lema: 'DOS IDEAS A LA VEZ',
    minimo: 75, maximo: 190, candidatos: 5, rampa: 60, maxNodos: 1500,
    tamanos: [[9, 9], [10, 9], [9, 10], [10, 10]],
    recetas: [
      r('incompleta', 'romper'), r('directa', 'romper', 'isla'), r('otra', 'llave'), r('encerrada', 'romper'), r('incompleta', 'isla'),
      r('directa', 'malo', 'llave'), r('prop', 'romper'), r('directa', 'flor'), r('incompleta', 'llave'), r('directa', 'empuja'),
      r('directa', 'llave', 'isla'), r('otra', 'malo'), r('magia', 'romper'), r('directa', 'otro'), r('encerrada', 'malo'),
      r('directa', 'puente', 'malo'), r('incompleta', 'flor'), r('bobo', 'romper'), r('directa', 'apartar', 'romper'), r('magia', 'isla'),
    ].map((x) => con(x, { lejos: [0, 2], estorbos: [0, 4] })),
  },
  {
    id: 'dificil', nombre: 'DIFÍCIL', lema: 'PIENSA ANTES DE EMPUJAR',
    minimo: 130, maximo: 280, candidatos: 4, rampa: 60, maxNodos: 2000,
    tamanos: [[10, 10], [11, 10], [10, 11]],
    recetas: [
      r('incompleta', 'romper', 'isla'), r('otra', 'romper'), r('directa', 'empuja', 'isla'), r('incompleta', 'malo', 'llave'), r('directa', 'flor', 'isla'),
      r('prop', 'llave', 'isla'), r('otra', 'flor'), r('incompleta', 'empuja'), r('directa', 'romper', 'otro'), r('magia', 'malo', 'llave'),
      r('incompleta', 'puente', 'malo'), r('prop', 'flor'), r('otra', 'puente', 'romper'), r('directa', 'llave', 'otro'), r('incompleta', 'llave', 'puente'),
    ].map((x) => con(x, { lejos: [1, 2], estorbos: [0, 5], senuelos: [0, 1] })),
  },
  {
    id: 'genio', nombre: 'GENIO', lema: 'PARA CABEZAS MUY CURIOSAS',
    minimo: 190, maximo: 450, candidatos: 3, rampa: 60, maxNodos: 2500,
    tamanos: [[11, 11], [12, 11], [11, 12]],
    recetas: [
      r('incompleta', 'romper', 'llave'), r('otra', 'romper', 'isla'), r('directa', 'romper', 'llave', 'isla'), r('incompleta', 'empuja', 'isla'), r('prop', 'romper', 'puente'),
      r('otra', 'flor', 'isla'), r('incompleta', 'llave', 'isla'), r('magia', 'empuja'), r('directa', 'malo', 'puente', 'romper'), r('otra', 'malo', 'puente'),
      r('incompleta', 'flor', 'malo'), r('prop', 'malo', 'llave'), r('magia', 'romper', 'llave'), r('otra', 'empuja', 'malo'),
    ].map((x) => con(x, { lejos: [1, 3], estorbos: [2, 7], senuelos: [0, 2] })),
  },
];

/** Reparte las recetas: primero en orden, luego por tandas barajadas, para que no se repitan seguidas. */
export function recetaDe(dif: number, numero: number): Receta {
  const { recetas } = DIFICULTADES[dif]!;
  const n = recetas.length;
  const tanda = Math.floor((numero - 1) / n);
  const orden = recetas.map((_, i) => i);
  if (tanda > 0) {
    new Azar(dif, tanda, 777).baraja(orden);
    // Que la primera de una tanda no repita la última de la anterior.
    const previa = tanda > 1 ? new Azar(dif, tanda - 1, 777).baraja(recetas.map((_, i) => i))[n - 1]! : n - 1;
    if (orden[0] === previa) orden.push(orden.shift()!);
  }
  return recetas[orden[(numero - 1) % n]!]!;
}

/**
 * Qué parte de la dificultad le toca a un nivel, de 0 (lo más fácil que salga) a 100. Sube despacio,
 * nunca llega al máximo y uno de cada cinco niveles es un respiro.
 */
export function exigenciaDe(dif: number, numero: number): number {
  const { rampa } = DIFICULTADES[dif]!;
  const sube = Math.floor((70 * Math.min(numero - 1, rampa)) / rampa);
  const vaiven = new Azar(dif, numero, 555).entre(-12, 12);
  return Math.max(0, Math.min(85, sube + vaiven - (numero % 5 === 0 ? 25 : 0)));
}

/** Los decorados van rotando, y cada dificultad empieza por uno distinto. */
const temaPara = (dif: number, numero: number): Tema =>
  TEMAS[(numero + dif * 3 + Math.floor(numero / TEMAS.length)) % TEMAS.length]!;

export interface Candidato {
  nivel: Nivel;
  medida: Medida;
}

/** Por qué no ha valido un intento (para las estadísticas). */
export type Fallo = 'no cabe' | 'frase de más' | 'sin solución' | 'demasiado grande' | 'atajo' | 'fuera de rango';

interface Montado {
  nivel: Nivel;
  inicial: Uint8Array;
  motor: Motor;
  obrado: Obrado;
}

/** Monta el tablero de un intento, sin comprobar si tiene solución. Es muy rápido. */
function monta(dif: number, numero: number, intento: number): Montado | Fallo {
  const d = DIFICULTADES[dif]!;
  const receta = recetaDe(dif, numero);
  const az = new Azar(dif, numero, intento, 1);
  const tema = temaPara(dif, numero);
  const [ancho, alto] = az.uno(d.tamanos);
  const [l0, l1] = receta.lejos ?? [0, 0];
  const [s0, s1] = receta.senuelos ?? [0, 0];
  const plan: Plan = {
    meta: receta.meta, candados: receta.candados, ancho, alto,
    lejos: az.entre(l0, l1), senuelos: az.entre(s0, s1), estorbos: receta.estorbos ?? [0, 3],
  };

  let obrado: Obrado;
  try {
    obrado = construye(az, tema, plan);
  } catch (e) {
    if (e instanceof NoCabe) return 'no cabe';
    throw e;
  }

  const tipo: number[] = [];
  const pos: number[] = [];
  obrado.o.casilla.forEach((t, c) => {
    if (t >= 0) {
      tipo.push(t);
      pos.push(c);
    }
  });
  const inicial = Uint8Array.from([...tipo, ...pos]);
  const motor = new Motor(ancho, alto, tipo.length);
  motor.carga(inicial);

  // Las reglas escritas tienen que ser justo las previstas: nada de frases formadas por casualidad.
  const escritas = motor.reglas().map((x) => `${x.sujeto},${x.objeto}`).sort().join(' ');
  if (escritas !== [...obrado.o.reglas].sort().join(' ')) return 'frase de más';

  const nivel: Nivel = {
    ancho, alto, tipo, pos, tema: tema.id,
    receta: [receta.meta, ...receta.candados].join('+'),
    titulo: obrado.titulo,
    partes: obrado.partes, alFinal: obrado.alFinal,
    pasos: 0, empujones: 0,
  };
  return { nivel, inicial, motor, obrado };
}

/** Monta y comprueba un intento concreto. */
export function intenta(dif: number, numero: number, intento: number): Candidato | Fallo {
  const d = DIFICULTADES[dif]!;
  const receta = recetaDe(dif, numero);
  const m = monta(dif, numero, intento);
  if (typeof m === 'string') return m;
  const { nivel, inicial, motor, obrado } = m;

  // Primero, ¿se puede ganar haciendo lo previsto? Es una búsqueda corta, parte por parte.
  const resolutor = new Resolutor(motor);
  const prevista = resolutor.resuelvePorPartes(inicial, obrado.partes, obrado.alFinal, MAX_PARTE);
  if (prevista.estado !== 'resuelto') return prevista.estado === 'imposible' ? 'sin solución' : 'demasiado grande';
  // Después, ¿hay algún atajo? Si lo hay, el nivel vale lo que valga el atajo.
  const directa = resolutor.resuelve(inicial, d.maxNodos, prevista.coste);
  let medida = mideSolucion(motor, inicial, prevista, directa.nodos);
  if (directa.estado === 'resuelto') {
    const otra = mideSolucion(motor, inicial, directa, directa.nodos);
    if (otra.puntos <= medida.puntos) medida = otra;
  }
  if (medida.reglas < obrado.reglasMin
    || (obrado.hundir && !medida.hundidos)
    || (obrado.abrir && !medida.abiertos)
    || (obrado.transformar && !medida.transformas)
    || (obrado.empujar && !medida.empujones)) return 'atajo';
  if (medida.puntos > d.maximo || (!receta.tranquila && medida.puntos < d.minimo)) return 'fuera de rango';

  return { nivel: { ...nivel, pasos: medida.pasos, empujones: medida.empujones }, medida };
}

const MAX_PARTE = 1500;
/** Intentos tras los que se conforma con los candidatos que tenga. */
const PACIENCIA = 90;

/**
 * Busca el nivel: reúne unos cuantos candidatos válidos y elige uno según lo exigente que toque ser.
 * `intento` permite volver a montarlo directamente con `intenta`, sin buscar.
 */
export function busca(dif: number, numero: number): Candidato & { intento: number } {
  const { candidatos, nombre } = DIFICULTADES[dif]!;
  const validos: (Candidato & { intento: number })[] = [];
  for (let i = 0; validos.length < candidatos && (i < PACIENCIA || !validos.length); i++) {
    const c = intenta(dif, numero, i);
    if (typeof c !== 'string') validos.push({ ...c, intento: i });
    if (i > 5000) throw new Error(`No sale el nivel ${numero} de ${nombre}`);
  }
  validos.sort((x, y) => x.medida.puntos - y.medida.puntos || x.intento - y.intento);
  return validos[Math.floor((exigenciaDe(dif, numero) * (validos.length - 1) + 50) / 100)]!;
}

/**
 * El nivel que toca. Los primeros de cada dificultad están ya elegidos (ver semillas.ts) y salen al
 * instante; los demás hay que buscarlos, y eso tarda un poco.
 */
export function genera(dif: number, numero: number): Nivel {
  const guardada = SEMILLAS[dif]?.[numero - 1];
  if (guardada) {
    const [intento, pasos, empujones] = guardada;
    const m = monta(dif, numero, intento);
    if (typeof m !== 'string') return { ...m.nivel, pasos, empujones };
  }
  return busca(dif, numero).nivel;
}

export const estaPreparado = (dif: number, numero: number): boolean => SEMILLAS[dif]?.[numero - 1] !== undefined;
