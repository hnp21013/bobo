// Pone en orden los niveles de banco.ts: cambia las palabras que solo hacen bulto por muros y cajas, lleva las
// reglas fijas a los bordes y busca algo más de sitio, sin que cambien las ideas que hacen falta ni la
// dificultad que le toca a cada uno (ver orden.ts en el generador).
//   node herramientas/orden.ts [pasada] [intentos por nivel] [dificultad]
//
// Cada pasada parte de lo que dejó la anterior y solo se queda con lo que mejora, así que se puede repetir con
// otro número de pasada y parar cuando se quiera: lo hecho se guarda cada minuto.
import { parentPort, Worker, workerData } from 'node:worker_threads';
import { availableParallelism, constants, setPriority } from 'node:os';
import { Azar } from '../src/juego/azar.ts';
import { BANCO } from '../src/juego/generador/banco.ts';
import { Juez, MAX_TABLEROS } from '../src/juego/generador/forja.ts';
import { escribeIdeas, escribeTablero, leeTablero } from '../src/juego/generador/formato.ts';
import { DIFICULTADES, cuesta } from '../src/juego/generador/generador.ts';
import { ordena } from '../src/juego/generador/orden.ts';
import { guardaBanco } from './reparto.ts';

interface Tarea { d: number; i: number; linea: string; pasada: number; intentos: number; cuantos: number }
interface Hecho { d: number; i: number; linea: string; antes: number; ahora: number }

const juez = new Juez(MAX_TABLEROS);

function trabaja({ d, i, linea, pasada, intentos, cuantos }: Tarea): Hecho {
  const b = leeTablero(linea.split(' ')[0]!);
  const f = juez.mira(b)!;
  const meta = cuesta(DIFICULTADES[d]!, i + 1, cuantos);
  const r = ordena(juez, new Azar(d, i, pasada), b, f, {
    intentos, menos: Math.min(f.dureza, 0.93 * meta, meta - 1.5), mas: Math.max(f.dureza, 1.08 * meta, meta + 2),
  });
  return { d, i, linea: `${escribeTablero(r.b)} ${juez.pasos(r.b)} ${escribeIdeas(r.ficha.ideas)}`.trim(), antes: r.antes, ahora: r.ahora };
}

if (workerData === 'orden') {
  parentPort!.on('message', (t: Tarea) => parentPort!.postMessage(trabaja(t)));
} else if (import.meta.main) {
  setPriority(constants.priority.PRIORITY_BELOW_NORMAL);
  const [pasada, intentos] = [Number(process.argv[2] ?? 1), Number(process.argv[3] ?? 2000)];
  const sola = process.argv[4] === undefined ? -1 : Number(process.argv[4]);
  const banco = BANCO.map((l) => [...l]);
  const tareas = banco.flatMap((l, d) => (sola >= 0 && sola !== d ? [] : l.map((linea, i): Tarea => ({ d, i, linea, pasada, intentos, cuantos: l.length }))));
  const hechos: Hecho[] = [];
  let siguiente = 0;
  let guardado = Date.now();
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 2) }, () => new Promise<void>((fin, mal) => {
    const w = new Worker(new URL(import.meta.url), { workerData: 'orden' });
    const pide = () => { const t = tareas[siguiente++]; if (t) w.postMessage(t); else { void w.terminate(); fin(); } };
    w.on('message', (h: Hecho) => {
      hechos.push(h);
      banco[h.d]![h.i] = h.linea;
      if (Date.now() - guardado > 60000) { guardado = Date.now(); guardaBanco(banco); console.log(`${hechos.length} de ${tareas.length}`); }
      pide();
    });
    w.on('error', mal);
    pide();
  })));
  guardaBanco(banco);
  const media = (l: number[]) => (l.reduce((a, b) => a + b, 0) / Math.max(1, l.length)).toFixed(1);
  DIFICULTADES.forEach((dif, d) => {
    const suyos = hechos.filter((h) => h.d === d);
    if (suyos.length) console.log(`${dif.nombre.padEnd(10)} desorden ${media(suyos.map((h) => h.antes))} → ${media(suyos.map((h) => h.ahora))}; mejoran ${suyos.filter((h) => h.ahora < h.antes).length} de ${suyos.length}`);
  });
}
