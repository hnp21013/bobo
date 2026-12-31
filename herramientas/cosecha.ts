// La cosecha: pone a trabajar a todos los talleres durante un buen rato y guarda lo mejor que sale.
// De aquí escoge después `reparto.ts` los niveles del juego.
//   node herramientas/cosecha.ts nueva [rondas] [primera ronda]   cada taller parte de cero
//   node herramientas/cosecha.ts cruce [rondas] [primera ronda]   cada taller parte de lo mejor de todas las anteriores
//
// Lo normal son dos rondas nuevas y luego un cruce: los niveles más retorcidos salen de mezclar buenos niveles
// de talleres distintos. Con los mismos números sale siempre lo mismo. Cada taller y ronda deja su archivo en
// .cosecha/, así que se puede parar y seguir. Trabaja con prioridad baja para no estorbar.
import { parentPort, Worker, workerData } from 'node:worker_threads';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { availableParallelism, constants, setPriority } from 'node:os';
import { Azar } from '../src/juego/azar.ts';
import type { Boceto } from '../src/juego/generador/boceto.ts';
import { Forja, Juez, MAX_TABLEROS, asienta, pule } from '../src/juego/generador/forja.ts';
import { TALLERES } from '../src/juego/generador/talleres.ts';

export const CARPETA = new URL('../.cosecha/', import.meta.url);
const INTENTOS = 40000;
/** De cuántos tableros al azar se escogen los padres de un cruce, y cuántos se quedan. */
const MUESTRA = 900;
const PADRES = 130;

/** Un nivel cosechado: el tablero y poco más; lo demás se vuelve a calcular al escoger. */
export interface Cosechado { taller: string; ancho: number; alto: number; casilla: number[] }

interface Tarea { k: number; ronda: number; cruce: boolean; intentos: number }
const archivo = ({ k, ronda, cruce }: Tarea) => new URL(`${TALLERES[k]!.id.replaceAll(' ', '-')}-${cruce ? 'cruce-' : ''}${ronda}.json`, CARPETA);
const lee = (f: string) => JSON.parse(readFileSync(new URL(f, CARPETA), 'utf8')) as Cosechado[];
export const bocetoDe = (c: Cosechado): Boceto => ({ ancho: c.ancho, alto: c.alto, casilla: Int16Array.from(c.casilla) });

/** En las rondas pares, tableros pequeños; en las impares y en los cruces, también algunos más grandes. */
const tope = (t: Tarea): number => (t.cruce || t.ronda % 2 ? MAX_TABLEROS : MAX_TABLEROS / 2);

function trabaja(t: Tarea): string {
  const taller = TALLERES[t.k]!;
  const max = tope(t);
  const juez = new Juez(max);
  const az = new Azar(t.ronda, t.k, t.cruce ? 2 : 1982);
  const f = new Forja(az, taller, juez, max);
  const inicio = performance.now();
  if (t.cruce) {
    // Vale lo de cualquier taller, pero no lo de otros cruces: si no, dependería de cuál acabe antes.
    const todos = readdirSync(CARPETA).filter((x) => !x.includes('-cruce-')).sort().flatMap(lee);
    const muestra = Array.from({ length: Math.min(MUESTRA, todos.length) }, () => bocetoDe(az.uno(todos)))
      .map(asienta).filter((b) => b !== null).map((b) => ({ b, ficha: juez.mira(b, max) })).filter((x) => x.ficha && !x.ficha.parpadea && x.ficha.ruido <= 1)
      .sort((x, y) => y.ficha!.dureza - x.ficha!.dureza);
    const vistas = new Set<string>();
    for (const { b, ficha } of muestra) {
      const clave = ficha!.ideas.map((i) => i.id).join(' ');
      if (vistas.has(clave) || vistas.size >= PADRES) continue;
      vistas.add(clave);
      f.siembra(b);
    }
  }
  for (let i = 0; i < t.intentos; i++) f.prueba();
  // Con lo mejor de cada combinación de ideas basta: se pule y se guarda.
  const buenas = f.joyas.filter((j) => j.ficha.ruido <= 2 && j.ficha.ingenio >= 4).sort((a, b) => b.calidad - a.calidad || a.ficha.dureza - b.ficha.dureza);
  const vistas = new Map<string, number>();
  const salida: Cosechado[] = [];
  for (const j of buenas) {
    // Hasta dos de cada combinación por cada tramo de dificultad.
    const clave = `${j.ficha.ideas.map((i) => i.id).join(' ')}|${j.ficha.dureza >> 3}`;
    const van = vistas.get(clave) ?? 0;
    if (van >= 2) continue;
    vistas.set(clave, van + 1);
    const { b } = pule(juez, j.b, j.ficha);
    salida.push({ taller: taller.id, ancho: b.ancho, alto: b.alto, casilla: [...b.casilla] });
  }
  mkdirSync(CARPETA, { recursive: true });
  writeFileSync(archivo(t), JSON.stringify(salida));
  const mejor = Math.max(0, ...f.joyas.map((j) => j.ficha.dureza));
  return `${taller.id.padEnd(13)} ${t.cruce ? 'cruce' : 'ronda'} ${t.ronda}: ${f.joyas.length} joyas, ${salida.length} guardadas, dureza hasta ${mejor}, ${((performance.now() - inicio) / 1000).toFixed(0)} s`;
}

if (workerData === 'cosecha') {
  parentPort!.on('message', (t: Tarea) => parentPort!.postMessage(trabaja(t)));
} else if (import.meta.main) {
  setPriority(constants.priority.PRIORITY_BELOW_NORMAL);
  const cruce = process.argv[2] === 'cruce';
  const [rondas, primera, intentos] = [Number(process.argv[3] ?? (cruce ? 1 : 2)), Number(process.argv[4] ?? 1), Number(process.argv[5] ?? INTENTOS)];
  const tareas: Tarea[] = [];
  for (let ronda = primera; ronda < primera + rondas; ronda++) TALLERES.forEach((_, k) => tareas.push({ k, ronda, cruce, intentos }));
  const faltan = tareas.filter((t) => !existsSync(archivo(t)));
  console.log(`${faltan.length} tareas por hacer de ${tareas.length}`);
  let siguiente = 0;
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 2) }, () => new Promise<void>((fin, mal) => {
    const w = new Worker(new URL(import.meta.url), { workerData: 'cosecha' });
    const pide = () => {
      const t = faltan[siguiente++];
      if (t) w.postMessage(t);
      else { void w.terminate(); fin(); }
    };
    w.on('message', (linea: string) => { console.log(linea); pide(); });
    w.on('error', mal);
    pide();
  })));
}
