// De dónde salen los niveles. `genera(dificultad, número)` da siempre el mismo nivel para los mismos
// datos, en cualquier aparato: así dos hermanos pueden hablar del "nivel 12 de FÁCIL".
//
// Los primeros de cada dificultad están ya escogidos, entre miles, en banco.ts. Cuando se acaban, se
// inventan: se toma uno de los mejores y se hace evolucionar aquí mismo hasta que es otro, vigilando que
// siga necesitando ideas igual de raras y que no se vuelva fácil. Por eso no se terminan nunca.

import { Azar } from '../azar.ts';
import type { Nivel } from '../nivel.ts';
import { Motor } from '../motor.ts';
import { COSA, NUM_TIPOS, PROP, TXT_NOMBRE, TXT_PROP, esNombre, esPropiedad, palabraDe, palabraProp } from '../palabras.ts';
import { TEMAS, type Tema } from '../temas.ts';
import { BANCO } from './banco.ts';
import { NADA, copia, gira, type Boceto } from './boceto.ts';
import { Juez, MAX_TABLEROS, huellaDe, pule } from './forja.ts';
import { escribeIdeas, escribeTablero, leeIdeas, leeTablero, type Clave } from './formato.ts';
import { desorden, ordena } from './orden.ts';
import { TALLERES, retoca, type Taller } from './talleres.ts';
import { consejo, titulosPara } from './titulos.ts';

export interface Dificultad {
  id: string;
  nombre: string;
  /** Una línea para el menú. */
  lema: string;
  /** Dureza del primer nivel y del último de los escogidos. */
  desde: number;
  hasta: number;
}

// Para hacerse una idea: dándoselos a resolver a cinco IA que no los conocían, los de dureza 10 salían a la
// primera, los de 30 obligaban a replantearse todo, y de 40 para arriba no salió ninguno. Los de la primera versión
// del juego, los que se pueden medir, iban de 4 a 10, y el que más llegaba a 15.
export const DIFICULTADES: readonly Dificultad[] = [
  { id: 'facil', nombre: 'FÁCIL', lema: 'UNA IDEA RARA CADA VEZ', desde: 11, hasta: 23 },
  { id: 'normal', nombre: 'NORMAL', lema: 'NADA ES LO QUE PARECE', desde: 20, hasta: 31 },
  { id: 'dificil', nombre: 'DIFÍCIL', lema: 'IDEAS QUE SE CRUZAN', desde: 28, hasta: 40 },
  { id: 'genio', nombre: 'GENIO', lema: 'PARA MENTES RETORCIDAS', desde: 36, hasta: 50 },
  { id: 'diabolico', nombre: 'DIABÓLICO', lema: '¿SEGURO QUE SE PUEDE?', desde: 46, hasta: 68 },
];

/**
 * La dureza que le toca al nivel `n` de una dificultad, contando desde 1. La cuesta sube deprisa al principio y
 * luego más tendida. Después de cada cinco hay un respiro (el 6, el 11, el 16...), y el último es el más difícil.
 */
export function cuesta({ desde, hasta }: Dificultad, n: number, cuantos: number): number {
  const x = (n - 1) / Math.max(1, cuantos - 1);
  return desde + (hasta - desde) * (0.6 * x + 0.4 * Math.sqrt(x) - (n > 1 && n % 5 === 1 ? 0.22 : 0));
}

/** Los decorados van rotando, y cada dificultad empieza por uno distinto. */
const temaPara = (dif: number, numero: number): Tema =>
  TEMAS[(numero + dif * 3 + Math.floor(numero / TEMAS.length)) % TEMAS.length]!;

/** Un nivel al que solo le falta el título, y los que le van bien. */
interface SinTitulo { nivel: Nivel; titulos: string[] }

/** Le pone a un tablero las cosas de un decorado. */
function viste(b: Boceto, claves: readonly Clave[], pasos: number, tema: Tema, az: Azar, dif: number): SinTitulo {
  const como = Array.from({ length: TXT_NOMBRE }, (_, i) => i);
  const reparte = (cosas: readonly number[], deQue: readonly number[]) => {
    const elegidas = az.baraja([...deQue]);
    cosas.forEach((c, i) => { como[c] = elegidas[i]!; });
  };
  reparte([COSA.MURO, COSA.VALLA], tema.muros);
  reparte([COSA.ROCA, COSA.CAJA], tema.empujables);
  reparte([COSA.AGUA, COSA.HOYO], tema.hondos);
  reparte([COSA.FUEGO, COSA.PINCHO], tema.malos);
  reparte([COSA.BANDERA, COSA.COPA], tema.metas);
  reparte([COSA.PATO, COSA.ROBOT], tema.otros);
  const traduce = (t: number): number => (t < TXT_NOMBRE ? como[t]! : esNombre(t) ? palabraDe(como[t - TXT_NOMBRE]!) : t);

  const tipo: number[] = [];
  const pos: number[] = [];
  b.casilla.forEach((t, c) => {
    if (t === NADA) return;
    tipo.push(traduce(t));
    pos.push(c);
  });
  const suyas = claves.map((k): Clave => ('sujeto' in k ? { ...k, sujeto: traduce(k.sujeto), objeto: traduce(k.objeto) } : k));
  const m = new Motor(b.ancho, b.alto, tipo.length);
  m.carga(Uint8Array.from([...tipo, ...pos]));
  const soyBobo = (m.props[COSA.BOBO]! & (1 << PROP.TU)) !== 0
    && !suyas.some((k) => k.que === 'formar' && k.sujeto !== COSA.BOBO && k.objeto === palabraProp(PROP.TU));
  return {
    nivel: { ancho: b.ancho, alto: b.alto, tipo, pos, tema: tema.id, titulo: '', pasos, consejos: suyas.slice(0, 4).map((k) => consejo(k, soyBobo)) },
    titulos: titulosPara(suyas, soyBobo, dif === 0),
  };
}

let juez: Juez | null = null;

/**
 * Lo que se trabaja para convertir un nivel del banco en otro distinto: retoques que se prueban, retoques
 * que tienen que salir bien, y tableros que se miran en total. Contando tableros y no segundos, todos los
 * móviles inventan el mismo nivel, y ninguno tarda una eternidad.
 */
const RETOQUES = 220;
const BASTAN = 24;
const DISTINTO = 6;
const PRESUPUESTO = 260000;
/** Tableros que puede tener, como mucho, el nivel del que se parte. */
const LIGERA = 3000;
/** Lo que se puede desordenar por el camino, y cuánto se repasa al final. */
const SE_CONSIENTE = 4;
const REPASO = 80;

/** Un taller que trabaja con lo que ya hay en el tablero y alguna cosa más. */
function tallerPara(b: Boceto, az: Azar): Taller {
  const cosas = new Set<number>([COSA.MURO]);
  const props = new Set<number>();
  for (const t of b.casilla) {
    if (t >= 0 && t < TXT_NOMBRE && t !== COSA.BOBO) cosas.add(t);
    else if (t >= 0 && t < NUM_TIPOS && esNombre(t) && t !== palabraDe(COSA.BOBO)) cosas.add(t - TXT_NOMBRE);
    else if (t >= 0 && esPropiedad(t)) props.add(t - TXT_PROP);
  }
  const otro = az.uno(TALLERES);
  cosas.add(az.uno(otro.cosas));
  props.add(az.uno(otro.props));
  return { id: 'aparte', lados: [4, 9], cosas: [...cosas], props: [...props], gustos: [], y: otro.y ?? 0 };
}

export interface Invento {
  b: Boceto;
  claves: Clave[];
  pasos: number;
  /** Para las estadísticas. */
  dureza: number;
  cambios: number;
}

/** Inventa un nivel nuevo, tan retorcido como los del final de su dificultad. */
export function inventa(dif: number, numero: number): Invento {
  juez ??= new Juez(MAX_TABLEROS);
  const az = new Azar(dif, numero, 2027);
  const suyos = BANCO[dif]!;
  // La madre, de la mitad más dura; así no se repiten hasta pasados muchos niveles.
  const mitad = Math.floor(suyos.length / 2);
  const madre = (k: number): string => suyos[mitad + ((k * 7919) % (suyos.length - mitad))]!;
  let mejor: Invento | null = null;
  let k = numero;
  for (let vez = 0; vez < 4; vez++, k += 17) {
    // Las que tienen miles de tableros posibles se saltan: con ellas no daría tiempo a cambiar nada.
    for (let i = 0; i < 12 && !juez.cabe(leeTablero(madre(k).split(' ')[0]!), LIGERA); i++) k += 17;
    const v = desciende(az, madre(k), az.uno(suyos));
    // Al pulirlo puede haberse quedado otra vez como su madre, o como otro del banco: entonces no es nuevo.
    if (yaEsta(v.b)) v.cambios = 0;
    if (!mejor || v.cambios > mejor.cambios) mejor = v;
    if (v.cambios >= DISTINTO) break; // si no, se prueba con otra madre
  }
  return mejor!;
}

let escogidos: Set<string> | null = null;

/** ¿Es uno de los niveles del banco, quizá girado? */
function yaEsta(b: Boceto): boolean {
  escogidos ??= new Set(BANCO.flat().map((l) => l.split(' ')[0]!));
  return escogidos.has(escribeTablero(b)) || escogidos.has(escribeTablero(gira(b)));
}

/** Hace evolucionar un nivel del banco hasta que es otro. */
function desciende(az: Azar, linea: string, otraLinea: string): Invento {
  juez ??= new Juez(MAX_TABLEROS);
  const madre = leeTablero(linea.split(' ')[0]!);
  const original = juez.mira(madre)!;
  let b = madre;
  let ficha = original;
  let huella = huellaDe(b, ficha);
  let cambios = 0;
  const taller = tallerPara(madre, az);
  const otra = leeTablero(otraLinea.split(' ')[0]!);
  const antes = juez.gastado;
  // Cada retoque puede desordenar un poco; mucho, no.
  const limite = desorden(madre, original) + SE_CONSIENTE;
  for (let i = 0; i < RETOQUES && cambios < BASTAN && juez.gastado - antes < PRESUPUESTO; i++) {
    const c = retoca(az, taller, b, huella, otra);
    const f = juez.mira(c, Math.min(MAX_TABLEROS, 500 + 2 * original.nodos));
    if (!f || f.ruido > 2 || f.parpadea || f.ingenio < 0.85 * original.ingenio || f.dureza < 0.92 * original.dureza || f.dureza > 1.3 * original.dureza) continue;
    if (desorden(c, f) > limite) continue;
    b = c;
    ficha = f;
    huella = huellaDe(b, f);
    cambios++;
  }
  ({ b, ficha } = pule(juez, b, ficha, false));
  ({ b, ficha } = ordena(juez, az, b, ficha, { intentos: REPASO, menos: 0.92 * original.dureza, mas: 1.3 * original.dureza, presupuesto: PRESUPUESTO / 3 }));
  return { b, claves: leeIdeas(escribeIdeas(ficha.ideas)), pasos: juez.pasos(b), dureza: ficha.dureza, cambios };
}

function prepara(dif: number, numero: number): SinTitulo {
  const az = new Azar(dif, numero, 48);
  const tema = temaPara(dif, numero);
  const guardado = BANCO[dif]?.[numero - 1];
  let b: Boceto;
  let claves: Clave[];
  let pasos: number;
  if (guardado) {
    const [tablero, cuantos, ...ideas] = guardado.split(' ');
    b = leeTablero(tablero!);
    claves = leeIdeas(ideas.join(' '));
    pasos = Number(cuantos);
  } else ({ b, claves, pasos } = inventa(dif, numero));
  // Los escogidos ya están puestos como mejor se leen; los inventados, unos tumbados y otros de pie.
  if (az.porciento(50) && !guardado) b = gira(b);
  return viste(copia(b), claves, pasos, tema, az, dif);
}

const repartidos: string[][] = [];

/**
 * Los títulos de los niveles escogidos se reparten todos de una vez: a cada nivel le toca, de los que le van
 * bien, el que lleve más tiempo sin salir. Así no hay dos cercanos que se llamen igual.
 */
function titulosDelBanco(dif: number): string[] {
  const ultimo = new Map<string, number>();
  return repartidos[dif] ??= BANCO[dif]!.map((_, i) => {
    const { titulos } = prepara(dif, i + 1);
    const k = (i + 5 * dif) % titulos.length; // que cada dificultad empiece por títulos distintos
    const turno = [...titulos.slice(k), ...titulos.slice(0, k)];
    const suyo = turno.reduce((a, b) => ((ultimo.get(b) ?? -1) < (ultimo.get(a) ?? -1) ? b : a));
    ultimo.set(suyo, i);
    return suyo;
  });
}

export function genera(dif: number, numero: number): Nivel {
  const { nivel, titulos } = prepara(dif, numero);
  nivel.titulo = estaPreparado(dif, numero) ? titulosDelBanco(dif)[numero - 1]! : titulos[numero % titulos.length]!;
  return nivel;
}

/** ¿Está ya escogido, o hay que inventarlo? Inventar tarda unos segundos. */
export const estaPreparado = (dif: number, numero: number): boolean => numero <= (BANCO[dif]?.length ?? 0);
