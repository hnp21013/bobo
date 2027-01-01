import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Azar } from '../src/juego/azar.ts';
import { BANCO } from '../src/juego/generador/banco.ts';
import { Juez, MAX_TABLEROS } from '../src/juego/generador/forja.ts';
import { escribeIdeas, escribeTablero, leeTablero } from '../src/juego/generador/formato.ts';
import { DIFICULTADES } from '../src/juego/generador/generador.ts';
import { desorden, ordena, sobrantes } from '../src/juego/generador/orden.ts';

const juez = new Juez(MAX_TABLEROS);

// Niveles de la versión 2.0, tal y como salían de la cosecha: apretados, y llenos de palabras que solo hacían bulto.
const REVUELTOS = [
  ['FÁCIL 12', 'B=1mm/...m./.M=../.b.2. 12 M2'],
  ['NORMAL 70', 'B=1g./..bmm/Mm7../...../1..mM/G=2==/....5 28 ~ @ -G2'],
  ['DIFÍCIL 75', 'B..F./=..=./1D.7./fb.=2/...2G 23 @ F>D D2 -F7'],
  ['DIABÓLICO 4', '.L.m.M/=...m=/3L=7.3/b..m.l/=B=1m./..2..M/.....= 39 L1 @ L2 -L7'],
  ['DIABÓLICO 13', 'M=3..b4/..3.A../=2Va=../8...1v./.m..m../...m.=./.....25 41 V1 A2 @'],
] as const;

for (const [cual, linea] of REVUELTOS) {
  test(`poner orden en ${cual} lo deja más claro sin cambiar el acertijo`, () => {
    const b = leeTablero(linea.split(' ')[0]!);
    const f = juez.mira(b)!;
    const encargo = { intentos: 300, menos: 0.9 * f.dureza - 1, mas: 1.1 * f.dureza + 1 };
    const r = ordena(juez, new Azar(7, 1), b, f, encargo);
    assert.ok(r.ahora < r.antes - 3, `de ${r.antes.toFixed(1)} a ${r.ahora.toFixed(1)}`);
    // Lo que devuelve es verdad: se vuelve a estudiar desde cero.
    const g = juez.mira(r.b)!;
    assert.ok(g, 'se puede ganar');
    assert.equal(escribeIdeas(g.ideas), escribeIdeas(f.ideas), 'hacen falta las mismas ideas');
    assert.ok(g.dureza >= encargo.menos && g.dureza <= encargo.mas, `dureza ${f.dureza} → ${g.dureza}`);
    assert.equal(desorden(r.b, g), r.ahora);
    assert.ok(sobrantes(r.b, g) <= sobrantes(b, f), 'no hay más palabras de sobra que antes');
    assert.ok(r.b.ancho <= 10 && r.b.alto <= 10);
    assert.equal(escribeTablero(ordena(juez, new Azar(7, 1), b, f, encargo).b), escribeTablero(r.b), 'con lo mismo sale siempre lo mismo');
  });
}

test('los niveles escogidos se leen bien', () => {
  for (const [d, dif] of DIFICULTADES.entries()) {
    const sobran = BANCO[d]!.map((l) => { const b = leeTablero(l.split(' ')[0]!); return sobrantes(b, juez.mira(b)!); });
    const media = sobran.reduce((a, b) => a + b, 0) / sobran.length;
    assert.ok(media <= 1.5, `${dif.nombre}: ${media.toFixed(2)} palabras de sobra por nivel`);
    assert.ok(Math.max(...sobran) <= 5, `${dif.nombre} ${sobran.indexOf(Math.max(...sobran)) + 1}: ${Math.max(...sobran)} palabras de sobra`);
  }
});
