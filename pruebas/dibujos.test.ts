import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COSAS, PROPIEDADES, TXT_ES, TXT_PROP, TXT_Y, palabraDe, propConcordada } from '../src/juego/palabras.ts';
import { NADA } from '../src/pantalla/colores.ts';
import { DIBUJOS, ICONOS } from '../src/pantalla/dibujos.ts';
import { ficha } from '../src/pantalla/fichas.ts';
import { FINA, GRUESA } from '../src/pantalla/letras.ts';
import { leeDibujo } from '../src/pantalla/lienzo.ts';
import { DIFICULTADES } from '../src/juego/generador/generador.ts';
import { leccion, NUM_LECCIONES } from '../src/juego/escuela.ts';

test('todas las cosas tienen dibujo de 16 × 16', () => {
  COSAS.forEach((c, i) => {
    assert.ok(DIBUJOS[i]?.length, c.nombre);
    for (const d of DIBUJOS[i]!.map(leeDibujo)) assert.deepEqual([d.ancho, d.alto], [16, 16], c.nombre);
  });
});

test('cada bloque de 8 × 8 usa como mucho dos colores, como en el Spectrum', () => {
  const todos = [...COSAS.flatMap((c, i) => DIBUJOS[i]!.map((d, k) => [`${c.nombre} ${k}`, d] as const)), ...Object.entries(ICONOS)];
  for (const [nombre, dibujo] of todos) {
    const { px } = leeDibujo(dibujo);
    for (const [bx, by] of [[0, 0], [8, 0], [0, 8], [8, 8]] as const) {
      const colores = new Set<number>();
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) colores.add(px[(by + y) * 16 + bx + x]!);
      // Lo transparente deja ver el fondo negro: cuenta como negro.
      if (colores.has(NADA)) { colores.delete(NADA); colores.add(0); }
      assert.ok(colores.size <= 2, `${nombre}, bloque ${bx},${by}: ${colores.size} colores`);
    }
  }
});

test('ninguna palabra se sale de su ficha ni se queda sin alguna letra', () => {
  const palabras: [string, number][] = [
    ...COSAS.map((c, i) => [c.nombre, palabraDe(i)] as [string, number]),
    ...PROPIEDADES.flatMap((_, p) => [propConcordada(p, 0), propConcordada(p, 6)].map((t) => [t, TXT_PROP + p] as [string, number])),
    ['ES', TXT_ES], ['ERES', TXT_ES], ['Y', TXT_Y],
  ];
  for (const [texto, tipo] of palabras) {
    const d = ficha(texto, tipo, 7, true);
    const fondo = d.px[0]!;
    // Las columnas de los lados son para la caja: no puede haber letra en ellas.
    for (let y = 0; y < 16; y++) {
      assert.equal(d.px[y * 16], fondo, `${texto} toca el lado izquierdo`);
      assert.equal(d.px[y * 16 + 15], fondo, `${texto} toca el lado derecho`);
    }
    assert.ok(d.px.some((c) => c !== fondo), texto);
  }
});

test('hay letra para todo lo que se escribe en la interfaz', () => {
  const quita = (s: string) => [...s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')];
  const textos = [
    ...PROPIEDADES.map((p) => p.explica), ...DIFICULTADES.flatMap((d) => [d.nombre, d.lema]),
    ...Array.from({ length: NUM_LECCIONES }, (_, i) => [leccion(i + 1).titulo, leccion(i + 1).ayuda]).flat(),
  ];
  for (const t of textos) {
    for (const c of quita(t)) {
      if (c === ' ') continue;
      assert.ok(GRUESA.has(c), `falta "${c}" en la letra gruesa (${t})`);
      assert.ok(FINA.has(c), `falta "${c}" en la letra fina (${t})`);
    }
  }
});
