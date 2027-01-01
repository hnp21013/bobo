import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIFICULTADES, estaPreparado, genera, inventa } from '../src/juego/generador/generador.ts';
import { BANCO } from '../src/juego/generador/banco.ts';
import { escribeIdeas, escribeTablero, leeTablero } from '../src/juego/generador/formato.ts';
import { Juez, MAX_TABLEROS } from '../src/juego/generador/forja.ts';
import { gira } from '../src/juego/generador/boceto.ts';
import { estadoInicial, motorDe } from '../src/juego/nivel.ts';
import { Partida } from '../src/juego/partida.ts';
import { Consejero, buscaPista } from '../src/juego/pista.ts';
import { Azar } from '../src/juego/azar.ts';
import type { Dir } from '../src/juego/motor.ts';

const juez = new Juez(MAX_TABLEROS);

const escogidos = new Set(BANCO.flat().map((l) => l.split(' ')[0]!));

test('el mismo número da siempre el mismo nivel, y otro número, otro', () => {
  for (const [d, n] of [[0, 3], [1, 77], [4, 12], [2, 4321]] as const) assert.deepEqual(genera(d, n), genera(d, n));
  assert.notDeepEqual(genera(0, 3).pos, genera(0, 4).pos);
});

for (const [d, dif] of DIFICULTADES.entries()) {
  const suyos = BANCO[d]!.map((l) => { const [tablero, pasos, ...ideas] = l.split(' '); return { tablero: tablero!, pasos: Number(pasos), ideas: ideas.join(' ') }; });

  test(`${dif.nombre}: los niveles escogidos se ganan, y solo con las ideas que dicen`, () => {
    assert.ok(suyos.length >= 100, `solo hay ${suyos.length}`);
    const durezas: number[] = [];
    for (const [i, v] of suyos.entries()) {
      const donde = `${dif.nombre} ${i + 1}: ${v.tablero}`;
      const b = leeTablero(v.tablero);
      assert.ok(b.ancho >= 4 && b.ancho <= 10 && b.alto >= 4 && b.alto <= 10, `${donde} mide ${b.ancho}×${b.alto}`);
      const f = juez.mira(b);
      assert.ok(f, `${donde} no se puede ganar`);
      assert.equal(escribeIdeas(f.ideas), v.ideas, `${donde}: hay que repetir "npm run reparto"`);
      assert.ok(!f.parpadea, donde);
      assert.equal(juez.pasos(b), v.pasos, `${donde}: los pasos que se guardan son los de las pistas`);
      durezas.push(f.dureza);
    }
    // La cuesta tiene que subir de verdad.
    const media = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
    const quinto = Math.floor(durezas.length / 5);
    const tramos = [0, 1, 2, 3, 4].map((k) => media(durezas.slice(k * quinto, (k + 1) * quinto)));
    tramos.forEach((m, k) => { if (k) assert.ok(m > tramos[k - 1]!, `la dificultad no sube: ${tramos.map((x) => x.toFixed(1)).join(' ')}`); });
  });

  test(`${dif.nombre}: cuando se acaban, se inventan otros igual de retorcidos`, () => {
    const numeros = [...Array.from({ length: 8 }, (_, i) => suyos.length + 1 + i), 1000 + d, 54321];
    assert.ok(numeros.every((n) => !estaPreparado(d, n)));
    const finales = suyos.slice(suyos.length >> 1).map((v) => juez.mira(leeTablero(v.tablero))!.dureza);
    for (const n of numeros) {
      const v = inventa(d, n);
      const donde = `${dif.nombre} ${n}: ${escribeTablero(v.b)}`;
      assert.ok(!escogidos.has(escribeTablero(v.b)) && !escogidos.has(escribeTablero(gira(v.b))), `${donde} ya estaba`);
      assert.ok(v.cambios >= 3, `${donde} solo ha cambiado ${v.cambios} veces`);
      assert.ok(v.dureza >= 0.85 * Math.min(...finales), `${donde} es demasiado fácil: ${v.dureza}`);
      assert.ok(v.claves.length > 0 && v.pasos > 0, donde);
    }
  });

  test(`${dif.nombre}: siguiendo las pistas se gana siempre, también tras dar tumbos`, () => {
    const numeros = [...Array.from({ length: 16 }, (_, i) => 1 + i * 9), 2024];
    let atascos = 0;
    for (const n of numeros) {
      const nivel = genera(d, n);
      const donde = `${dif.nombre} ${n}`;
      const m = motorDe(nivel);
      assert.ok(m.hayTu() && !m.haGanado(), `${donde}: empieza con alguien y sin haber ganado`);
      assert.equal(new Set(nivel.pos).size, nivel.pos.length, `${donde}: una sola cosa por casilla`);
      assert.ok(nivel.titulo && nivel.consejos.length > 0, donde);
      const p = new Partida(nivel);
      const c = new Consejero(nivel);
      const az = new Azar(n, d);
      if (n % 2) {
        for (let i = 0; i < 30 && !p.ganada; i++) {
          p.mueve(az.hasta(4) as Dir);
          if (p.perdida) p.deshace();
        }
      }
      for (let i = 0; !p.ganada; i++) {
        assert.ok(i < 120, `${donde}: demasiadas pistas`);
        const estado = p.estado();
        let consejo = c.consejo(estado);
        if (!consejo) {
          const r = buscaPista(nivel, estado, [...p.atras()]);
          assert.notEqual(r.tipo, 'ni idea', donde);
          if (r.tipo === 'atasco') {
            // Hay que deshacer justo lo que dice, y desde ahí sí se puede.
            atascos++;
            for (let k = 0; k < r.deshacer; k++) p.deshace();
            assert.equal(buscaPista(nivel, p.estado(), [...p.atras()]).tipo, 'plan', donde);
            continue;
          }
          if (r.tipo === 'plan') c.aprende(estado, r.pasos);
          consejo = c.consejo(estado)!;
        }
        for (const q of consejo.pasos) assert.ok(p.mueve(q), `${donde}: la pista no hace nada`);
        assert.ok(!p.perdida, `${donde}: la pista mata a TÚ`);
      }
    }
    assert.ok(atascos > 0, 'la prueba no ha encontrado ningún atasco');
  });
}

test('dos niveles cercanos no se llaman igual', () => {
  for (const [d, dif] of DIFICULTADES.entries()) {
    const titulos = BANCO[d]!.map((_, i) => genera(d, i + 1).titulo);
    titulos.forEach((t, i) => assert.ok(!titulos.slice(Math.max(0, i - 6), i).includes(t), `${dif.nombre} ${i + 1}: otra vez ${t}`));
  }
});

test('no hay dos niveles iguales', () => {
  const todos = BANCO.flat().map((l) => l.split(' ')[0]);
  assert.equal(new Set(todos).size, todos.length);
});

test('deshacer devuelve exactamente al tablero anterior, y REPETIR se puede deshacer', () => {
  const nivel = genera(1, 5);
  const p = new Partida(nivel);
  const az = new Azar(1, 2, 3);
  const vistos = [p.estado()];
  for (let i = 0; i < 200 && vistos.length < 30 && !p.ganada; i++) if (p.mueve(az.hasta(4) as Dir) && !p.ganada) vistos.push(p.estado());
  if (p.ganada) { p.deshace(); }
  const rastro = p.rastro;
  p.reinicia();
  assert.deepEqual(p.estado(), estadoInicial(nivel));
  p.deshace();
  assert.equal(p.rastro, rastro, 'se recupera lo que había antes de REPETIR');
  while (p.deshace()) { vistos.pop(); assert.deepEqual(p.estado(), vistos.at(-1)); }
  assert.deepEqual(p.estado(), estadoInicial(nivel));
  p.repite(rastro);
  assert.equal(p.rastro, rastro, 'una partida guardada se puede continuar');
});
