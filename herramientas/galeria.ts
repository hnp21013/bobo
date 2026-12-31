// Dibuja muchos niveles juntos en un PNG, para juzgarlos de un vistazo.
//   node herramientas/galeria.ts <salida.png> <dificultad> <de> <a> [columnas]
import { busca, exigenciaDe } from '../src/juego/generador/generador.ts';
import { motorDe } from '../src/juego/nivel.ts';
import { temaDe } from '../src/juego/temas.ts';
import { LADO } from '../src/pantalla/fichas.ts';
import { Lienzo } from '../src/pantalla/lienzo.ts';
import { pintaTablero, vistaDe } from '../src/pantalla/tablero.ts';
import { guardaPng } from './png.ts';

const [salida, d, a, b, c] = process.argv.slice(2);
const dif = Number(d);
const niveles = [];
for (let n = Number(a); n <= Number(b); n++) {
  const t = performance.now();
  const r = busca(dif, n);
  niveles.push({ n, ...r });
  const m = r.medida;
  console.log(`#${n} ${r.nivel.titulo} [${r.nivel.receta}] ${m.puntos} pts (exig ${exigenciaDe(dif, n)}), ${m.pasos} pasos, ${m.empujones} empujones, ${m.giros} tandas, ${m.reglas} reglas; intento ${r.intento}, ${(performance.now() - t).toFixed(0)} ms`);
}
const cols = Number(c ?? 4);
const aw = Math.max(...niveles.map((v) => v.nivel.ancho)) * LADO + 12;
const ah = Math.max(...niveles.map((v) => v.nivel.alto)) * LADO + 24;
const l = new Lienzo(cols * aw, Math.ceil(niveles.length / cols) * ah);
niveles.forEach(({ n, nivel }, i) => {
  const x = (i % cols) * aw + 6;
  const y = Math.floor(i / cols) * ah + 12;
  l.fina(nivel.titulo, x + 12, y - 9, 14);
  l.texto(String(n), x - 4, y - 10, 13);
  l.marco(x - 2, y - 2, nivel.ancho * LADO + 4, nivel.alto * LADO + 4, temaDe(nivel.tema).borde || 7, 2);
  pintaTablero(l, vistaDe(motorDe(nivel)), temaDe(nivel.tema), x, y);
});
guardaPng(l, salida!, 2);
