import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bocetoDeTexto, estadoDe, gira } from '../src/juego/generador/boceto.ts';
import { Juez, pule } from '../src/juego/generador/forja.ts';
import { escribeIdeas, escribeTablero, leeIdeas, leeTablero, type Clave } from '../src/juego/generador/formato.ts';
import { TRUCOS } from '../src/juego/generador/trucos.ts';
import { consejo, titulosDe, titulosPara } from '../src/juego/generador/titulos.ts';
import { COSAS, PROPIEDADES, palabraDe, palabraProp, tipoDe } from '../src/juego/palabras.ts';

const juez = new Juez(30000);
const mira = (dibujo: string) => juez.mira(bocetoDeTexto(dibujo));
const ideas = (dibujo: string) => mira(dibujo)?.ideas.map((i) => i.id);

for (const t of TRUCOS) {
  test(`el truco "${t.id}" hace falta de verdad`, () => {
    const suyas = ideas(t.dibujo);
    assert.ok(suyas, 'no tiene solución, o es demasiado grande');
    assert.ok(suyas.includes(t.idea), `se gana sin "${t.idea}": ${suyas.join(', ')}`);
  });
}

test('si hay otra manera de ganar, la idea ya no es imprescindible', () => {
  // El mismo truco de ser el muro, pero la bandera está a la vista.
  assert.ok(!ideas(`
    .    .    .    .  .       .       bandera
    .    MURO .    .  muro    muro    muro
    .    .    .    .  muro    bandera muro
    .    BOBO ES   TÚ muro    muro    muro
    .    bobo .    .  .       .       .
    MURO ES   DURO .  BANDERA ES      META`)!.includes('muro=TÚ'));
});

test('una regla que se forma de rebote no cuenta como idea', () => {
  // Al empujar META se escriben a la vez BANDERA ES META y ROCA ES META, pero aquí no hay ninguna roca.
  const f = mira(`
    BOBO ES      TÚ ROCA .    bandera
    .    .       .  ES   .    .
    .    BANDERA ES .    META bobo`)!;
  assert.deepEqual(f.ideas.map((i) => i.id), ['premio=META']);
  assert.equal(f.ruido, 1);
});

test('girar un tablero no cambia lo que hay que pensar', () => {
  for (const t of TRUCOS.slice(0, 6)) {
    const b = bocetoDeTexto(t.dibujo);
    const f = juez.mira(b)!;
    const g = juez.mira(gira(b))!;
    assert.deepEqual([g.ideas, g.ingenio, g.enredo, g.nodos], [f.ideas, f.ingenio, f.enredo, f.nodos], t.id);
  }
});

test('pulir quita lo que sobra sin perder la idea', () => {
  const b = bocetoDeTexto(TRUCOS[0]!.dibujo.replace('.    bobo .    .  .       .       .', '.    bobo .    .  roca    .       muro'));
  const antes = juez.mira(b)!;
  const { b: limpio, ficha } = pule(juez, b, antes);
  assert.ok(estadoDe(limpio).length < estadoDe(b).length);
  assert.equal(ficha.ideas[0]!.id, antes.ideas[0]!.id);
});

test('los niveles se guardan como texto y se recuperan iguales', () => {
  for (const t of TRUCOS) {
    const b = bocetoDeTexto(t.dibujo);
    assert.deepEqual(leeTablero(escribeTablero(b)), b);
    const f = juez.mira(b)!;
    const claves = leeIdeas(escribeIdeas(f.ideas));
    assert.ok(claves.length > 0);
    for (const soyBobo of [true, false]) {
      for (const k of claves) assert.match(consejo(k, soyBobo), /^[A-ZÁÉÍÓÚÑÜ ¿?¡!.,:]+$/, 'solo letras que sabe dibujar la pantalla');
      for (const claro of [true, false]) assert.ok(titulosPara(claves, soyBobo, claro).every((t) => t.length <= 26));
    }
  }
});

test('los títulos y las pistas están bien dichos', () => {
  const que = (que: 'formar' | 'romper', sujeto: string, objeto: string) => ({ que, sujeto: tipoDe(sujeto), objeto: tipoDe(objeto) });
  const todos = (k: ReturnType<typeof que>, soyBobo = true) => titulosPara([k], soyBobo, true);
  assert.equal(consejo(que('formar', 'agua', 'TÚ'), true), '¿Y SI TÚ FUERAS EL AGUA?');
  assert.equal(consejo(que('romper', 'puerta', 'DURO'), true), 'HAY UNA REGLA QUE ESTORBA: LA PUERTA ES DURA.');
  assert.equal(consejo(que('romper', 'agua', 'HUNDE'), true), 'HAY UNA REGLA QUE ESTORBA: EL AGUA HUNDE.');
  assert.equal(consejo(que('romper', 'roca', 'META'), true), 'AUNQUE TE GUSTE, HAY QUE ROMPER ESTA REGLA: LA ROCA ES META.');
  assert.ok(todos(que('romper', 'agua', 'HUNDE')).includes('¿DE VERDAD HUNDE?'));
  assert.ok(todos(que('romper', 'llave', 'MALO')).includes('¿DE VERDAD ES MALA?'));
  assert.ok(todos(que('romper', 'bobo', 'EMPUJA')).includes('NO EMPUJES A BOBO'));
  // Si estás siendo otra cosa, que Bobo sea la meta no significa que lo seas tú.
  assert.match(consejo(que('formar', 'bobo', 'META'), true), /HASTA TÚ/);
  assert.doesNotMatch(consejo(que('formar', 'bobo', 'META'), false), /TÚ/);
  assert.ok(todos(que('formar', 'bobo', 'META'), false).every((t) => !/TÚ|MÍRATE/.test(t)));
});

test('de NORMAL en adelante, el título no destripa el nivel', () => {
  const nombres = [...COSAS.map((c) => c.nombre), ...PROPIEDADES.flatMap((p) => [p.nombre, p.femenino ?? p.nombre])];
  const claves: Clave[] = [{ que: 'palabra al agua' }, { que: 'ida y vuelta' }, { que: 'sacrificio' }, { que: 'varios' }];
  for (const que of ['formar', 'romper'] as const) {
    for (const s of COSAS.keys()) {
      for (const o of COSAS.keys()) if (o !== s) claves.push({ que, sujeto: s, objeto: palabraDe(o) });
      for (const p of PROPIEDADES.keys()) claves.push({ que, sujeto: s, objeto: palabraProp(p) });
    }
  }
  const vistos = new Set<string>();
  for (const k of claves) {
    for (const soyBobo of [true, false]) {
      const { claros, velados } = titulosDe(k, soyBobo);
      assert.ok(velados.length >= 3 && new Set([...claros, ...velados]).size === claros.length + velados.length, JSON.stringify(k));
      for (const t of velados) {
        vistos.add(t);
        assert.ok(t.length <= 26, t);
        for (const palabra of t.split(/[^A-ZÁÉÍÓÚÜÑ]+/)) assert.ok(!nombres.includes(palabra), `"${t}" dice ${palabra}`);
      }
      for (const t of [...claros, ...velados]) assert.match(t, /^[A-ZÁÉÍÓÚÑÜ ¿?¡!.,]+$/, 'solo letras que sabe dibujar la pantalla');
      // Siempre cabe al menos uno de los que cuentan la idea.
      assert.ok(claros.some((t) => t.length <= 26), JSON.stringify(k));
    }
  }
  assert.ok(vistos.size > 80, `solo hay ${vistos.size}`);
});
