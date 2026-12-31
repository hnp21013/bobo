// Escribe niveles como texto, con el cuento de cómo se ganan. Sirve para juzgarlos sin tener que jugarlos.
//   node herramientas/muestra.ts <dificultad> <de> [a]
import { MUERTO, S_ABIERTO, S_GANA, S_HUNDIDO, S_TRANSFORMA } from '../src/juego/motor.ts';
import { estadoInicial, motorDe, textoDeEstado, type Nivel } from '../src/juego/nivel.ts';
import { esPalabra, fraseDe, textoDe } from '../src/juego/palabras.ts';
import { Resolutor } from '../src/juego/resolutor.ts';
import { DIFICULTADES, estaPreparado, genera } from '../src/juego/generador/generador.ts';

const nombre = (t: number): string => (esPalabra(t) ? textoDe(t) : textoDe(t).toLowerCase());

/** Cuenta la solución más sencilla: qué se empuja y qué reglas cambian. */
export function cuento(v: Nivel): string {
  const inicial = estadoInicial(v);
  const { pasos } = new Resolutor(20000).resuelve(v.ancho, v.alto, inicial);
  const m = motorDe(v);
  const reglas = () => new Map(m.reglas().map((r) => [r.sujeto * 256 + r.objeto, fraseDe(r.sujeto, r.objeto)]));
  const lineas: string[] = [];
  let antes = reglas();
  let empujon = '';
  let veces = 0;
  const vuelca = () => { if (empujon) lineas.push(`· ${empujon}${veces > 1 ? ` ×${veces}` : ''}`); empujon = ''; veces = 0; };
  for (const d of pasos) {
    const e = m.estado.slice();
    m.paso(d);
    const n = m.n;
    const movidas: string[] = [];
    const pasa: string[] = [];
    for (let i = 0; i < n; i++) {
      if (e[n + i] === MUERTO) continue;
      if (m.pos[i] === MUERTO) pasa.push(`${m.causa[i] === S_HUNDIDO ? 'se hunde' : m.causa[i] === S_ABIERTO ? 'se gasta' : 'desaparece'} ${nombre(e[i]!)}`);
      else if (e[n + i] !== m.pos[i] && !(m.bits[e[i]!]! & 64)) movidas.push(nombre(e[i]!));
    }
    if (m.sucesos & S_TRANSFORMA) pasa.push('se transforma');
    const ahora = reglas();
    for (const [k, f] of antes) if (!ahora.has(k)) pasa.push(`ya no: ${f}`);
    for (const [k, f] of ahora) if (!antes.has(k)) pasa.push(`ahora: ${f}`);
    if (m.sucesos & S_GANA) pasa.push('¡GANA!');
    antes = ahora;
    if (movidas.length) {
      const s = `${movidas.join(' + ')} ${'→↓←↑'[d]}`;
      if (s === empujon) veces++;
      else { vuelca(); empujon = s; veces = 1; }
    }
    if (pasa.length) { vuelca(); lineas.push(`    ${pasa.join(', ')}`); }
  }
  vuelca();
  return `${lineas.join('\n')}\n(${pasos.length} pasos)`;
}

if (import.meta.main) {
  const [dif, de, a] = process.argv.slice(2).map(Number) as [number, number, number?];
  for (let n = de; n <= (a ?? de); n++) {
    const t = performance.now();
    const v = genera(dif, n);
    console.log(`\n=== ${DIFICULTADES[dif]!.nombre} ${n}: ${v.titulo}  (${v.tema}, ${v.ancho}×${v.alto}${estaPreparado(dif, n) ? '' : `, inventado en ${(performance.now() - t).toFixed(0)} ms`})`);
    console.log(textoDeEstado(v.ancho, v.alto, estadoInicial(v)));
    v.consejos.forEach((c) => console.log(`  ? ${c}`));
    console.log(cuento(v));
  }
}
