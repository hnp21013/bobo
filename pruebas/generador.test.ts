import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIFICULTADES, busca, genera, recetaDe } from '../src/juego/generador/generador.ts';
import { SEMILLAS } from '../src/juego/generador/semillas.ts';
import { estadoInicial, motorDe } from '../src/juego/nivel.ts';
import { Partida } from '../src/juego/partida.ts';
import { Consejero, buscaPista } from '../src/juego/pista.ts';
import { Azar } from '../src/juego/azar.ts';
import type { Dir } from '../src/juego/motor.ts';

test('el mismo número da siempre el mismo nivel', () => {
  for (const [d, n] of [[0, 3], [1, 77], [2, 12]] as const) {
    assert.deepEqual(genera(d, n), genera(d, n));
  }
  assert.notDeepEqual(genera(0, 3).pos, genera(0, 13).pos);
});

test('los niveles ya elegidos son los mismos que saldrían buscándolos', () => {
  for (const [d, n] of [[0, 9], [1, 4], [2, 3]] as const) {
    if (!SEMILLAS[d]?.[n - 1]) continue;
    assert.deepEqual(genera(d, n), busca(d, n).nivel, `${DIFICULTADES[d]!.nombre} ${n}: hay que repetir "npm run semillas"`);
  }
});

test('dos niveles seguidos nunca son del mismo tipo', () => {
  for (let d = 0; d < DIFICULTADES.length; d++) {
    for (let n = 1; n < 200; n++) assert.notEqual(recetaDe(d, n), recetaDe(d, n + 1), `${DIFICULTADES[d]!.nombre} ${n}`);
  }
});

for (const [d, dif] of DIFICULTADES.entries()) {
  // Una muestra de los que ya están elegidos y otra de los que se inventan sobre la marcha.
  const numeros = [...Array.from({ length: d < 2 ? 40 : 20 }, (_, i) => 1 + i * 3), ...(d < 2 ? [901, 5003, 70007] : [901, 5003])];
  test(`${dif.nombre}: todos se pueden ganar siguiendo las pistas`, () => {
    for (const n of numeros) {
      const nivel = genera(d, n);
      const donde = `${dif.nombre} ${n}`;
      assert.ok(nivel.ancho <= 12 && nivel.alto <= 12, donde);
      const m = motorDe(nivel);
      assert.ok(m.hayTu() && !m.haGanado(), `${donde}: empieza con alguien y sin haber ganado`);
      assert.equal(new Set(nivel.pos).size, nivel.pos.length, `${donde}: una sola cosa por casilla`);

      const p = new Partida(nivel);
      const c = new Consejero(nivel);
      for (let i = 0; !p.ganada; i++) {
        assert.ok(i < 80, `${donde}: demasiadas pistas`);
        const estado = p.estado();
        let consejo = c.consejo(estado);
        if (!consejo) {
          const r = buscaPista(nivel, estado, [...p.atras()]);
          assert.equal(r.tipo, 'plan', `${donde}: sin solución`);
          if (r.tipo === 'plan') c.aprende(estado, r.pasos);
          consejo = c.consejo(estado)!;
        }
        for (const q of [...consejo.camino, consejo.dir]) assert.ok(p.mueve(q), `${donde}: la pista no hace nada`);
        assert.ok(!p.perdida, `${donde}: la pista mata a Bobo`);
      }
    }
  });
}

test('si el jugador se atasca, la pista dice cuánto deshacer y desde ahí se gana', () => {
  let atascos = 0;
  for (let n = 1; n <= 30; n++) {
    const nivel = genera(0, n);
    const p = new Partida(nivel);
    const az = new Azar(n, 4);
    for (let i = 0; i < 40 && !p.ganada; i++) {
      p.mueve(az.hasta(4) as Dir);
      if (p.perdida) p.deshace();
    }
    if (p.ganada) continue;
    const r = buscaPista(nivel, p.estado(), [...p.atras()]);
    assert.notEqual(r.tipo, 'ni idea', `nivel ${n}`);
    if (r.tipo !== 'atasco') continue;
    atascos++;
    for (let i = 0; i < r.deshacer; i++) p.deshace();
    assert.equal(buscaPista(nivel, p.estado(), [...p.atras()]).tipo, 'plan', `nivel ${n}`);
  }
  assert.ok(atascos > 0, 'la prueba no ha encontrado ningún atasco');
});

test('deshacer devuelve exactamente al tablero anterior, y REPETIR se puede deshacer', () => {
  const nivel = genera(1, 5);
  const p = new Partida(nivel);
  const az = new Azar(1, 2, 3);
  const vistos = [p.estado()];
  while (vistos.length < 30) if (p.mueve(az.hasta(4) as Dir) && !p.ganada) vistos.push(p.estado()); else if (p.ganada) break;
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
