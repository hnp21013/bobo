// Elige de antemano los primeros niveles de cada dificultad, para que en el móvil salgan al instante.
// Hay que repetirlo cada vez que cambie algo del generador: npm run semillas [niveles por dificultad]
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { writeFileSync } from 'node:fs';
import { DIFICULTADES, busca } from '../src/juego/generador/generador.ts';

if (!isMainThread) {
  parentPort!.on('message', ({ dif, n }: { dif: number; n: number }) => {
    const { intento, nivel } = busca(dif, n);
    parentPort!.postMessage([intento, nivel.pasos, nivel.empujones]);
  });
} else {
  const cuantos = Number(process.argv[2] ?? 150);
  const inicio = performance.now();
  // Primero los más lentos, para que todos los procesos acaben a la vez.
  const tareas = DIFICULTADES.flatMap((_, dif) => Array.from({ length: cuantos }, (_, i) => ({ dif, n: i + 1 }))).reverse();
  const salida: [number, number, number][][] = DIFICULTADES.map(() => []);
  let siguiente = 0;
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 2) }, () => new Promise<void>((fin, mal) => {
    const w = new Worker(new URL(import.meta.url));
    let actual = tareas[0]!;
    const pide = () => {
      const t = tareas[siguiente++];
      if (!t) { void w.terminate(); fin(); return; }
      actual = t;
      w.postMessage(t);
    };
    w.on('message', (r: [number, number, number]) => { salida[actual.dif]![actual.n - 1] = r; pide(); });
    w.on('error', mal);
    pide();
  })));
  const texto = `// Generado por \`npm run semillas\`. No editar a mano.
// Para cada dificultad y nivel: [intento, pasos, empujones].
export const SEMILLAS: readonly (readonly (readonly [number, number, number])[])[] = [
${salida.map((l, d) => `  // ${DIFICULTADES[d]!.nombre}\n  [${l.map((x) => `[${x.join(',')}]`).join(',')}],`).join('\n')}
];
`;
  writeFileSync(new URL('../src/juego/generador/semillas.ts', import.meta.url), texto);
  console.log(`${tareas.length} niveles en ${((performance.now() - inicio) / 1000).toFixed(0)} s`);
}
