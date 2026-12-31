// Escoge, de todo lo cosechado, los niveles que salen en el juego, y los escribe en banco.ts.
//   node herramientas/reparto.ts [niveles por dificultad]
//
// Cada dificultad sigue una cuesta de "dureza". Para cada peldaño se busca el nivel más limpio e ingenioso
// que tenga esa dureza, que no se parezca a ninguno de los ya escogidos y que no vaya de lo mismo que los
// últimos: la gracia de una idea rara se gasta si sale tres veces seguidas.
import { parentPort, Worker, workerData } from 'node:worker_threads';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { COSA, PROP, TXT_PROP, esPalabra, palabraDe } from '../src/juego/palabras.ts';
import { NADA, bocetoDeTexto, casillasCon, gira, type Boceto } from '../src/juego/generador/boceto.ts';
import { Juez, MAX_TABLEROS, asienta, familiaDe, pule, recargado } from '../src/juego/generador/forja.ts';
import { escribeIdeas, escribeTablero, leeIdeas, leeTablero, type Clave } from '../src/juego/generador/formato.ts';
import { DIFICULTADES } from '../src/juego/generador/generador.ts';
import { TRUCOS } from '../src/juego/generador/trucos.ts';
import { CARPETA, bocetoDe, type Cosechado } from './cosecha.ts';

interface Candidato {
  tablero: string;
  taller: string;
  familia: string;
  /** La idea más rara: es la que se recuerda del nivel. */
  principal: string;
  /** Esa idea sin decir con qué: convertir a Bobo en roca o en llave es la misma ocurrencia. */
  truco: string;
  /** De qué va, en general: cambiar la meta, disfrazarse, transformar cosas... */
  clase: string;
  ideas: string;
  dureza: number;
  ingenio: number;
  enredo: number;
  ruido: number;
  cambios: number;
  recargado: number;
  pasos: number;
}

/** Lo mínimo que se le pide a un nivel de cada dificultad, además de la dureza. */
const MINIMO = [{ enredo: 5, cambios: 2 }, { enredo: 9, cambios: 2 }, { enredo: 13, cambios: 3 }, { enredo: 17, cambios: 4 }, { enredo: 22, cambios: 5 }] as const;

function trucoDe(k: Clave): string {
  if (!('sujeto' in k)) return k.que;
  const quien = k.sujeto === COSA.BOBO ? 'bobo' : 'cosa';
  if (k.objeto < TXT_PROP) return `${k.que} ${quien} > ${k.objeto === palabraDe(COSA.BOBO) ? 'bobo' : 'cosa'}`;
  const p = k.objeto - TXT_PROP;
  // Romper lo que estorba es lo mismo estorbe como estorbe.
  return k.que === 'formar' ? `${quien} ${p}` : `romper ${p === PROP.EMPUJA || p === PROP.META || p === PROP.TU || p === PROP.ABRE ? p : 'estorbo'}`;
}

function claseDe(k: Clave): string {
  if (k.que !== 'formar') return k.que;
  if (k.objeto < TXT_PROP) return 'magia';
  const p = k.objeto - TXT_PROP;
  return p === PROP.META ? 'meta' : p === PROP.TU ? 'disfraz' : p === PROP.EMPUJA ? 'empujar' : p === PROP.ABRE || p === PROP.CIERRA ? 'cerradura' : 'otra';
}

let juez: Juez | null = null;

function estudia({ tablero: crudo, taller }: { tablero: string; taller: string }): Candidato | null {
  juez ??= new Juez(MAX_TABLEROS);
  let b = asienta(leeTablero(crudo));
  let f = b && juez.mira(b);
  if (b && f && escribeTablero(b) !== crudo) ({ b, ficha: f } = pule(juez, b, f)); // al asentarlo puede sobrar algo
  if (!b) return null;
  const tablero = escribeTablero(b);
  if (!f || f.ruido > 1 || f.ingenio < 3 || f.parpadea) return null;
  // Lo que se quiere es que cueste dar con la idea, no que haya que empujar mucho.
  if (f.enredo > 8 + 1.6 * f.ingenio) return null;
  const ideas = escribeIdeas(f.ideas);
  const primera = leeIdeas(ideas)[0]!;
  return {
    tablero, taller, familia: familiaDe(f), principal: f.ideas[0]!.id, truco: trucoDe(primera), clase: claseDe(primera), ideas,
    dureza: f.dureza, ingenio: f.ingenio, enredo: f.enredo, ruido: f.ruido, cambios: f.cambios, recargado: recargado(b), pasos: juez.pasos(b),
  };
}

/** Huella de cómo están colocadas las piezas unas respecto a otras, para reconocer niveles casi iguales. */
const BITS = 2048;
function huella(b: Boceto): Uint32Array {
  const h = new Uint32Array(BITS / 32);
  const llenas = casillasCon(b, (t) => t !== NADA);
  for (const c of llenas) {
    for (const d of llenas) {
      const dx = (d % b.ancho) - (c % b.ancho);
      const dy = Math.floor(d / b.ancho) - Math.floor(c / b.ancho);
      if (c === d || Math.abs(dx) > 2 || Math.abs(dy) > 2) continue;
      if (!esPalabra(b.casilla[c]!) && !esPalabra(b.casilla[d]!)) continue; // dos muros juntos no dicen nada
      const k = (Math.imul(b.casilla[c]! * 96 + b.casilla[d]!, 0x9e3779b1) ^ Math.imul((dx + 2) * 5 + dy + 2, 0x85ebca6b)) >>> 0;
      h[(k >>> 5) % h.length]! |= 1 << (k & 31);
    }
  }
  return h;
}
const cuenta = (x: number): number => { let n = 0; for (let v = x; v; v &= v - 1) n++; return n; };
function parecido(a: Uint32Array, b: Uint32Array): number {
  let y = 0;
  let o = 0;
  for (let i = 0; i < a.length; i++) { y += cuenta(a[i]! & b[i]!); o += cuenta(a[i]! | b[i]!); }
  return o ? y / o : 1;
}

if (workerData === 'reparto') {
  parentPort?.on('message', (l: { tablero: string; taller: string }[]) => parentPort!.postMessage(l.map(estudia).filter(Boolean)));
} else if (import.meta.main) {
  const cuantos = Number(process.argv[2] ?? 100);
  const crudos = new Map<string, string>();
  for (const f of readdirSync(CARPETA)) {
    for (const c of JSON.parse(readFileSync(new URL(f, CARPETA), 'utf8')) as Cosechado[]) {
      crudos.set(escribeTablero(bocetoDe(c)), c.taller);
    }
  }
  for (const t of TRUCOS) crudos.set(escribeTablero(bocetoDeTexto(t.dibujo)), 'a mano');

  const tandas: { tablero: string; taller: string }[][] = [];
  const todos = [...crudos].map(([tablero, taller]) => ({ tablero, taller }));
  for (let i = 0; i < todos.length; i += 40) tandas.push(todos.slice(i, i + 40));
  const candidatos: Candidato[] = [];
  let siguiente = 0;
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 2) }, () => new Promise<void>((fin, mal) => {
    const w = new Worker(new URL(import.meta.url), { workerData: 'reparto' });
    const pide = () => { const t = tandas[siguiente++]; if (t) w.postMessage(t); else { void w.terminate(); fin(); } };
    w.on('message', (l: Candidato[]) => { candidatos.push(...l); pide(); });
    w.on('error', mal);
    pide();
  })));
  // Que no dependa de qué proceso acabe antes, y sin repetidos.
  candidatos.sort((a, b) => (a.tablero < b.tablero ? -1 : a.tablero > b.tablero ? 1 : 0));
  for (let i = candidatos.length - 1; i > 0; i--) if (candidatos[i]!.tablero === candidatos[i - 1]!.tablero) candidatos.splice(i, 1);
  console.log(`${todos.length} cosechados, ${candidatos.length} buenos, ${new Set(candidatos.map((c) => c.familia)).size} familias de ideas`);

  const huellas = new Map(candidatos.map((c) => { const b = leeTablero(c.tablero); return [c, [huella(b), huella(gira(b))] as const]; }));
  const elegidos: Candidato[] = [];
  const usadas = { familia: new Map<string, number>(), principal: new Map<string, number>(), clase: new Map<string, number>() };
  const suma = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
  const banco: Candidato[][] = [];
  const libres = new Set(candidatos);

  for (const d of DIFICULTADES) {
    const suyos: Candidato[] = [];
    // Por fácil que sea, algo hay que hacer; y cuanto más arriba, más enredado tiene que ser llevarlo a cabo.
    const minimo = MINIMO[banco.length]!;
    const valen = [...libres].filter((c) => c.enredo >= minimo.enredo && c.cambios >= minimo.cambios && c.pasos >= 6);
    // Lo más difícil es lo que más escasea: en la última dificultad se escoge empezando por el final, para que
    // no se gaste antes de llegar.
    const alReves = banco.length === DIFICULTADES.length - 1;
    for (let k = 0; k < cuantos; k++) {
      const n = alReves ? cuantos - 1 - k : k;
      // La cuesta sube deprisa al principio y luego más tendida. Después de cada cinco hay un respiro (el 6, el 11,
      // el 16...), y el último es el más difícil de todos.
      const x = n / Math.max(1, cuantos - 1);
      const meta = d.desde + (d.hasta - d.desde) * (0.6 * x + 0.4 * Math.sqrt(x)) - (n && n % 5 === 0 ? 0.22 * (d.hasta - d.desde) : 0);
      let mejor: Candidato | null = null;
      let nota = -Infinity;
      const previos = suyos.slice(-12);
      const enClase = new Map<string, number>();
      for (const p of suyos) enClase.set(p.clase, (enClase.get(p.clase) ?? 0) + 1);
      for (const c of valen) {
        if (!libres.has(c)) continue;
        const lejos = Math.abs(c.dureza - meta);
        if (lejos > 9) continue;
        let v = -1.6 * lejos - (lejos > 3 ? 4 * (lejos - 3) : 0) - (9 * (enClase.get(c.clase) ?? 0)) / (suyos.length + 6) - 0.22 * c.recargado - 2 * c.ruido + (8 * c.ingenio) / c.dureza + (c.taller === 'a mano' ? 5 : 0)
          - 2.5 * (usadas.familia.get(c.familia) ?? 0) - 0.06 * (usadas.principal.get(c.principal) ?? 0);
        previos.forEach((p, i) => {
          const cerca = (i + 1 + 12 - previos.length) / 12;
          if (p.principal === c.principal) v -= 5 * cerca;
          if (p.familia === c.familia) v -= 8 * cerca;
          if (p.truco === c.truco) v -= 5 * cerca;
          if (p.taller === c.taller) v -= 0.8 * cerca;
          if (p.clase === c.clase && previos.length - i <= 4) v -= 6 / (previos.length - i);
        });
        if (v <= nota) continue;
        const [h] = huellas.get(c)!;
        let igual = 0;
        for (const e of elegidos) {
          const [a, g] = huellas.get(e)!;
          igual = Math.max(igual, parecido(h, a), parecido(h, g));
          if (igual > 0.45) break;
        }
        if (igual > 0.45) continue;
        v -= 6 * igual;
        if (v > nota) { nota = v; mejor = c; }
      }
      if (!mejor) { console.log(`${d.nombre} ${n + 1}: no hay ninguno de dureza ${meta.toFixed(1)}`); break; }
      libres.delete(mejor);
      elegidos.push(mejor);
      suyos.push(mejor);
      suma(usadas.familia, mejor.familia);
      suma(usadas.principal, mejor.principal);
      suma(usadas.clase, mejor.clase);
    }
    if (alReves) suyos.reverse();
    banco.push(suyos);
    const q = (f: (c: Candidato) => number) => [0, 0.25, 0.5, 0.75, 1].map((p) => f(suyos[Math.min(suyos.length - 1, Math.floor(p * suyos.length))]!)).join(' ');
    if (suyos.length) console.log(`${d.nombre.padEnd(10)} ${suyos.length} niveles; dureza ${q((c) => c.dureza)}; ingenio ${q((c) => c.ingenio)}; enredo ${q((c) => c.enredo)}; pasos ${q((c) => c.pasos)}; ${new Set(suyos.map((c) => c.familia)).size} familias`);
  }
  console.log('clases:', [...usadas.clase].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
  console.log('ideas principales:', [...usadas.principal].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
  const texto = `// Generado por \`npm run reparto\`. Se puede leer, y hasta corregir a mano: el formato está en formato.ts.
export const BANCO: readonly (readonly string[])[] = [
${banco.map((l, i) => `  // ${DIFICULTADES[i]!.nombre}\n  [\n${l.map((c) => `    '${`${c.tablero} ${c.pasos} ${c.ideas}`.trim()}',`).join('\n')}\n  ],`).join('\n')}
];
`;
  writeFileSync(new URL('../src/juego/generador/banco.ts', import.meta.url), texto);
}
