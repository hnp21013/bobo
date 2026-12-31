// Estadísticas del generador, para afinarlo.
//   node herramientas/muestra.ts recetas [segundos por receta]   éxito y dificultad de cada receta
//   node herramientas/muestra.ts niveles <dificultad> <de> <a>   escribe los niveles como texto
// Las estadísticas se reparten entre varios procesos.
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { DIFICULTADES, busca, intenta, exigenciaDe, recetaDe } from '../src/juego/generador/generador.ts';
import { estadoInicial, textoDeEstado } from '../src/juego/nivel.ts';

interface Tarea { dif: number; k: number; ms: number }

function mide({ dif, k, ms }: Tarea): string {
  const puntos: number[] = [];
  const fallos: Record<string, number> = {};
  const inicio = performance.now();
  let i = 0;
  // Variantes de la misma receta: el mismo puesto en tandas distintas cambia de tema.
  while (performance.now() - inicio < ms && i < 3000) {
    const c = intenta(dif, k + 1, i++);
    if (typeof c === 'string') fallos[c] = (fallos[c] ?? 0) + 1;
    else puntos.push(c.medida.puntos);
  }
  const porIntento = (performance.now() - inicio) / i;
  puntos.sort((x, y) => x - y);
  const q = (f: number) => (puntos.length ? puntos[Math.min(puntos.length - 1, Math.floor(f * puntos.length))]! : '-');
  const rec = recetaDe(dif, k + 1);
  const exito = puntos.length / i;
  const pc = (n: number) => `${Math.round((100 * n) / i)}%`;
  return `${DIFICULTADES[dif]!.id.padEnd(10)} ${[rec.meta, ...rec.candados].join('+').padEnd(27)} éxito ${`${(100 * exito).toFixed(1)}%`.padStart(6)}  puntos ${[0, 0.1, 0.5, 0.9, 1].map((f) => String(q(f)).padStart(4)).join('')}  ${porIntento.toFixed(1).padStart(5)} ms/intento ${exito ? (porIntento / exito).toFixed(0).padStart(5) : '    -'} ms/válido  ${Object.entries(fallos).sort((x, y) => y[1] - x[1]).map(([f, n]) => `${f} ${pc(n)}`).join(', ')}`;
}

if (!isMainThread) {
  parentPort!.on('message', (t: Tarea) => parentPort!.postMessage(mide(t)));
  void workerData;
} else {
  const [orden, a, b, c] = process.argv.slice(2);
  if (orden === 'recetas') {
    const ms = Number(a ?? 2) * 1000;
    const tareas: Tarea[] = DIFICULTADES.flatMap((d, dif) => d.recetas.map((_, k) => ({ dif, k, ms })));
    const salida: string[] = [];
    let siguiente = 0;
    const obreros = Math.max(1, availableParallelism() - 2);
    await Promise.all(Array.from({ length: obreros }, () => new Promise<void>((fin) => {
      const w = new Worker(new URL(import.meta.url));
      let actual = -1;
      const pide = () => {
        actual = siguiente++;
        if (actual >= tareas.length) { void w.terminate(); fin(); } else w.postMessage(tareas[actual]);
      };
      w.on('message', (linea: string) => { salida[actual] = linea; pide(); });
      pide();
    })));
    console.log(salida.join('\n'));
  } else {
    const dif = Number(a);
    for (let n = Number(b); n <= Number(c ?? b); n++) {
      const t = performance.now();
      const { nivel: v, medida: m, intento } = busca(dif, n);
      console.log(`\n#${n} ${v.titulo}  [${v.receta}] ${v.tema} ${v.ancho}x${v.alto}  puntos ${m.puntos} (exigencia ${exigenciaDe(dif, n)})  pasos ${m.pasos} empujones ${m.empujones} giros ${m.giros} reglas ${m.reglas} nodos ${m.nodos}  intento ${intento}, ${(performance.now() - t).toFixed(0)} ms`);
      console.log(textoDeEstado(v.ancho, v.alto, estadoInicial(v)));
    }
  }
}
