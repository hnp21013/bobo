import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apuntaVictoria, cuantas, lee, rastroDe, siguiente } from '../src/app/guardado.ts';
import { marcaDe, nivelDeTexto } from '../src/juego/nivel.ts';

const VIEJO = {
  version: 1, actual: 1, sonido: false, vibra: true, teclas: false,
  partida: { jugador: 0, modo: 2, numero: 7, rastro: '0123' },
  jugadores: [
    { nombre: 'LEO', color: 14, hechos: { '-1': { 1: 2, 2: 2, 3: 1 }, 0: { 1: 2, 2: 1 }, 4: { 1: 2 } }, ultimo: { '-1': 4, 0: 3, 4: 2 }, vistas: [0, 1, 2] },
    { nombre: 'EVA', color: 13, hechos: {}, ultimo: {}, vistas: [] },
  ],
};

test('quien jugaba con la primera versión no pierde ni una estrella', () => {
  const d = lee(JSON.stringify(VIEJO));
  const [leo, eva] = d.jugadores as [typeof d.jugadores[0], typeof d.jugadores[0]];
  assert.equal(d.version, 2);
  assert.equal(cuantas(leo), 6, 'siguen contando todas');
  assert.equal(cuantas(leo, -1), 3, 'la escuela no ha cambiado');
  assert.equal(siguiente(leo, -1), 4);
  // Los niveles son otros: cada dificultad empieza por el primero.
  assert.equal(cuantas(leo, 0), 0);
  assert.equal(siguiente(leo, 0), 1);
  assert.equal(siguiente(leo, 4), 1);
  assert.equal(leo.novedad, true, 'hay que contárselo');
  assert.ok(!eva.novedad, 'a quien no había jugado, no');
  const soloEscuela = lee(JSON.stringify({ ...VIEJO, jugadores: [{ ...VIEJO.jugadores[0], hechos: { '-1': { 1: 2 } } }] })).jugadores[0]!;
  assert.deepEqual([soloEscuela.antiguas, soloEscuela.novedad], [0, true], 'los mandos también han cambiado');
  assert.equal(d.partida, null, 'una partida a medias de un nivel que ya no existe no sirve');
  assert.deepEqual([d.actual, d.sonido, d.teclas], [1, false, false], 'los ajustes se quedan como estaban');
});

test('la actualización solo se hace una vez', () => {
  const d = lee(JSON.stringify(VIEJO));
  apuntaVictoria(d.jugadores[0]!, 0, 1, false);
  delete d.jugadores[0]!.novedad;
  const otra = lee(JSON.stringify(d));
  assert.equal(cuantas(otra.jugadores[0]!), 7);
  assert.equal(siguiente(otra.jugadores[0]!, 0), 2, 'el primero ya está hecho');
  assert.ok(!otra.jugadores[0]!.novedad);
});

test('una partida a medias de la escuela sí se conserva', () => {
  const d = lee(JSON.stringify({ ...VIEJO, partida: { jugador: 0, modo: -1, numero: 4, rastro: '00' } }));
  assert.equal(d.partida?.rastro, '00');
});

test('una partida a medias no se sigue si el tablero ha cambiado', () => {
  const nivel = nivelDeTexto('BOBO ES TÚ .\nbobo . ROCA roca');
  const marca = marcaDe(nivel);
  const p = { jugador: 1, modo: 2, numero: 7, rastro: '0123', marca };
  assert.equal(rastroDe(p, 1, 2, 7, marca), '0123');
  assert.equal(rastroDe(p, 0, 2, 7, marca), '', 'es de otro jugador');
  assert.equal(rastroDe(p, 1, 2, 8, marca), '', 'es de otro nivel');
  // El mismo número, pero con las piezas en otro sitio o con otra forma.
  for (const otro of ['BOBO ES TÚ .\nbobo ROCA . roca', 'BOBO ES TÚ\nbobo . ROCA\nroca . .', 'BOBO ES TÚ .\nbobo . ROCA caja']) {
    assert.notEqual(marcaDe(nivelDeTexto(otro)), marca);
    assert.equal(rastroDe(p, 1, 2, 7, marcaDe(nivelDeTexto(otro))), '');
  }
  const { marca: _, ...vieja } = p;
  assert.equal(rastroDe(vieja, 1, 2, 7, marca), '', 'las de antes no decían de qué tablero eran');
  assert.equal(rastroDe({ ...vieja, modo: -1 }, 1, -1, 7, marca), '0123', 'pero la escuela no ha cambiado');
  assert.equal(rastroDe(null, 1, 2, 7, marca), '');
});

test('con datos vacíos o estropeados se empieza de cero', () => {
  for (const t of [null, 'null', '{}', '{"version":9,"jugadores":[]}', '{"version":2}']) assert.deepEqual(lee(t).jugadores, []);
  assert.throws(() => lee('{esto no es'), 'y si ni siquiera se entiende, quien llama lo recoge');
});
