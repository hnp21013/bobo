import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ABA, ARR, DER, IZQ, S_GANA, S_REGLAS, type Dir } from '../src/juego/motor.ts';
import { estadoInicial, motorDe, nivelDeTexto, textoDeEstado } from '../src/juego/nivel.ts';
import { Resolutor } from '../src/juego/resolutor.ts';
import { fraseDe, tipoDe } from '../src/juego/palabras.ts';

const FLECHAS: Record<string, Dir> = { '>': DER, v: ABA, '<': IZQ, '^': ARR };

/** Juega los pasos indicados y devuelve el motor. */
function juega(dibujo: string, pasos: string) {
  const m = motorDe(nivelDeTexto(dibujo));
  for (const p of pasos) m.paso(FLECHAS[p]!);
  return m;
}
const dibuja = (m: ReturnType<typeof juega>) => textoDeEstado(m.ancho, m.alto, m.estado).replace(/ +/g, ' ');
const limpia = (s: string) => s.trim().split('\n').map((f) => f.trim().replace(/\s+/g, ' ')).join('\n');

function comprueba(antes: string, pasos: string, despues: string) {
  assert.equal(limpia(dibuja(juega(antes, pasos))), limpia(despues));
}

test('TÚ se mueve y no se sale del tablero', () => {
  comprueba('BOBO ES TÚ .\nbobo . . .', '>>', 'BOBO ES TÚ .\n. . bobo .');
  comprueba('BOBO ES TÚ .\nbobo . . .', '<v', 'BOBO ES TÚ .\nbobo . . .');
});

test('lo DURO no deja pasar; sin regla se atraviesa', () => {
  comprueba('BOBO ES TÚ . .\nMURO ES DURO . .\nbobo muro . . .', '>', 'BOBO ES TÚ . .\nMURO ES DURO . .\nbobo muro . . .');
  comprueba('BOBO ES TÚ .\nbobo muro . .', '>>', 'BOBO ES TÚ .\n. muro bobo .');
});

test('se empuja una fila entera, salvo que tope con algo', () => {
  const reglas = 'BOBO ES TÚ . . .\nROCA ES EMPUJA . . .\n';
  comprueba(`${reglas}bobo roca roca . . .`, '>', `${reglas}. bobo roca roca . .`);
  comprueba(`${reglas}. . . bobo roca roca`, '>', `${reglas}. . . bobo roca roca`);
  comprueba(
    `${reglas}MURO ES DURO . . .\nbobo roca muro . . .`, '>',
    `${reglas}MURO ES DURO . . .\nbobo roca muro . . .`,
  );
});

test('las palabras se empujan y las reglas cambian al momento', () => {
  const m = juega('BOBO ES TÚ . .\n. . . . .\nMURO ES DURO . .\n. . bobo muro .', '');
  assert.equal(m.paso(DER), false);
  m.paso(IZQ);
  assert.ok(m.paso(ARR)); // empuja ES hacia arriba
  assert.ok(m.sucesos & S_REGLAS);
  m.paso(ABA);
  m.paso(DER);
  assert.ok(m.paso(DER), 'el muro ya no es duro');
});

test('formar META encima de TÚ gana', () => {
  const m = juega('BOBO ES TÚ . . .\n. . . . . .\nbobo BANDERA ES META . .\n. bandera . . . .', '');
  assert.equal(m.haGanado(), false);
  for (const d of [ABA, DER] as const) m.paso(d);
  assert.ok(m.sucesos & S_GANA);
  const n = juega('BOBO ES TÚ . .\n. . . . .\nBOBO ES . META bobo', '<');
  assert.ok(n.sucesos & S_GANA, 'BOBO ES META gana sin bandera');
});

test('las frases se leen en vertical y con Y', () => {
  const m = juega('BOBO . . . .\nES . MURO Y ROCA\nTÚ . . . ES\n. . . . DURO\nbobo . . . .', '');
  const frases = m.reglas().map((r) => fraseDe(r.sujeto, r.objeto)).sort();
  assert.deepEqual(frases, ['BOBO ERES TÚ', 'LA ROCA ES DURA']);
  const h = juega('BOBO ES TÚ . . . .\nMURO Y ROCA ES DURO Y META\nbobo . . . . . .', '');
  assert.deepEqual(h.reglas().map((r) => fraseDe(r.sujeto, r.objeto)).sort(), [
    'BOBO ERES TÚ', 'EL MURO ES DURO', 'EL MURO ES META', 'LA ROCA ES DURA', 'LA ROCA ES META',
  ]);
});

test('lo que HUNDE se traga una cosa y desaparece', () => {
  const reglas = 'BOBO ES TÚ . .\nROCA ES EMPUJA . .\nAGUA ES HUNDE . .\n';
  comprueba(`${reglas}bobo roca agua . .`, '>>', `${reglas}. . bobo . .`);
  const m = juega(`${reglas}bobo agua . . .`, '>');
  assert.equal(m.hayTu(), false, 'Bobo se ha hundido');
  assert.equal(m.paso(DER), false, 'y ya no hay a quien mover');
});

test('una palabra también se puede hundir, y su regla deja de valer', () => {
  const m = juega('BOBO ES TÚ . .\nAGUA ES HUNDE . .\nMURO ES DURO agua .\n. . . . .\nbobo . . . .', '');
  m.paso(ARR);
  assert.equal(m.reglas().length, 3);
  const k = juega('BOBO ES TÚ . .\nAGUA ES HUNDE . .\nbobo MURO ES DURO agua', '>');
  assert.deepEqual(k.reglas().map((r) => fraseDe(r.sujeto, r.objeto)), ['BOBO ERES TÚ', 'EL AGUA ES HUNDE']);
});

test('lo MALO elimina a TÚ y a nadie más', () => {
  const reglas = 'BOBO ES TÚ . .\nFUEGO ES MALO . .\nROCA ES EMPUJA . .\n';
  assert.equal(juega(`${reglas}bobo fuego . . .`, '>').hayTu(), false);
  comprueba(`${reglas}bobo roca fuego . .`, '>', `${reglas}. bobo roca+fuego . .`);
});

test('la llave abre la puerta y se gasta; Bobo no', () => {
  const reglas = 'BOBO ES TÚ . .\nLLAVE ES ABRE Y EMPUJA\nPUERTA ES CIERRA . .\n';
  comprueba(`${reglas}bobo puerta . . .`, '>', `${reglas}bobo puerta . . .`);
  comprueba(`${reglas}bobo llave puerta . .`, '>', `${reglas}. bobo . . .`);
  const otra = 'BOBO ES TÚ Y ABRE\nPUERTA ES CIERRA . .\n';
  comprueba(`${otra}bobo puerta . . .`, '>', `${otra}. bobo . . .`);
});

test('una cosa se convierte en otra', () => {
  const m = juega('BOBO ES TÚ . . .\nROCA ES . BANDERA bobo .\nroca . roca . . .', '<');
  assert.equal(limpia(dibuja(m)), limpia('BOBO ES TÚ . . .\nROCA ES BANDERA bobo . .\nbandera . bandera . . .'));
  const fija = juega('BOBO ES TÚ . . .\nROCA ES . BANDERA bobo .\nROCA ES ROCA roca . .', '<');
  assert.ok(limpia(dibuja(fija)).endsWith('ROCA ES ROCA roca . .'), 'LA ROCA ES ROCA la protege');
});

test('varios TÚ avanzan a la vez, aunque vayan en fila', () => {
  const reglas = 'MURO ES TÚ . . .\nMURO ES DURO . . .\n';
  comprueba(`${reglas}muro muro muro . . .`, '>', `${reglas}. muro muro muro . .`);
  comprueba(`${reglas}. . . muro muro muro`, '>', `${reglas}. . . muro muro muro`);
});

test('las frases concuerdan en castellano', () => {
  const f = (s: string, o: string) => fraseDe(tipoDe(s), tipoDe(o));
  assert.equal(f('bobo', 'TÚ'), 'BOBO ERES TÚ');
  assert.equal(f('puerta', 'DURO'), 'LA PUERTA ES DURA');
  assert.equal(f('agua', 'MALO'), 'EL AGUA ES MALA');
  assert.equal(f('árbol', 'DURO'), 'EL ÁRBOL ES DURO');
  assert.equal(f('roca', 'BANDERA'), 'LA ROCA ES BANDERA');
});

// ---------------------------------------------------------------- resolutor

const resolutor = new Resolutor(50000);

function resuelve(dibujo: string) {
  const nivel = nivelDeTexto(dibujo);
  const r = resolutor.resuelve(nivel.ancho, nivel.alto, estadoInicial(nivel));
  if (r.estado === 'resuelto') {
    // La solución tiene que ganar de verdad cuando se juega.
    const j = motorDe(nivel);
    r.pasos.forEach((p, i) => {
      assert.ok(j.paso(p), `el paso ${i} no hace nada`);
      assert.equal(!!(j.sucesos & S_GANA), i === r.pasos.length - 1, `gana en el paso ${i}`);
    });
  }
  return r;
}

test('el resolutor encuentra el camino más corto', () => {
  const r = resuelve(`
    BOBO  ES TÚ . BANDERA ES META
    MURO  ES DURO . . . .
    .     .  muro . . . .
    bobo  .  muro . bandera . .
    .     .  .    . . . .`);
  assert.equal(r.estado, 'resuelto');
  assert.equal(r.pasos.length, 6);
});

test('el resolutor sabe cuándo es imposible', () => {
  // Desde abajo se pueden empujar las palabras hacia arriba y romper la regla del muro.
  assert.equal(resuelve(`
    BOBO ES TÚ muro bandera
    . . . muro muro
    MURO ES DURO . .
    BANDERA ES META . .
    bobo . . . .`).estado, 'resuelto');
  // Con las mismas frases arrinconadas no hay nada que hacer.
  assert.equal(resuelve(`
    BOBO ES TÚ muro bandera
    . . . muro muro
    . bobo . . .
    BANDERA ES META . .
    MURO ES DURO . .`).estado, 'imposible');
});

test('dos conjuntos de reglas distintos no se confunden aunque compartan las palabras', () => {
  // La firma identifica las reglas activas. Sumando mal, "la roca es META y el muro es TÚ" daba el mismo número
  // que "la roca es TÚ y el muro es META".
  const firma = (dibujo: string) => juega(dibujo, '').firma;
  assert.notEqual(firma('ROCA ES META\nMURO ES TÚ .\nmuro . .'.replace(' .\n', '\n')), firma('ROCA ES TÚ\nMURO ES META\nmuro . .'));
  assert.equal(firma('ROCA ES META\nMURO ES TÚ\nmuro . .'), firma('MURO ES TÚ\nROCA ES META\nmuro . .'));
});

test('el resolutor usa agua, llaves, transformaciones y cambios de identidad', () => {
  assert.equal(resuelve(`
    BOBO ES TÚ . muro BANDERA
    ROCA ES EMPUJA . muro ES
    AGUA ES HUNDE . muro META
    . . . . muro .
    bobo . roca . agua bandera
    . . . . muro .
    MURO ES DURO . muro .`).estado, 'resuelto');
  assert.equal(resuelve(`
    BOBO ES TÚ . . BANDERA
    . . . . . ES
    ROCA . . . . META
    ES . . . . .
    . BANDERA . bobo . roca
    . . . . . .`).estado, 'resuelto');
  const otro = resuelve(`
    . . . . . .
    PATO . . . muro muro
    BOBO ES TÚ . muro pato
    . . . . muro bandera
    . . bobo . muro muro
    BANDERA ES META MURO ES DURO`);
  assert.equal(otro.estado, 'resuelto');
});
