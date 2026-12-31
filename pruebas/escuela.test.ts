import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NUM_LECCIONES, leccion } from '../src/juego/escuela.ts';
import { estadoInicial, motorDe } from '../src/juego/nivel.ts';
import { S_ABIERTO, S_EMPUJON, S_HUNDIDO, S_REGLAS, S_TRANSFORMA } from '../src/juego/motor.ts';
import { Resolutor } from '../src/juego/resolutor.ts';

// Qué tiene que pasar en la solución de cada lección para que enseñe lo que dice enseñar.
const ESPERADO: Record<number, number> = {
  3: S_EMPUJON, 4: S_REGLAS, 5: S_REGLAS, 6: S_HUNDIDO, 7: S_ABIERTO, 8: S_REGLAS, 9: S_REGLAS, 10: S_TRANSFORMA, 11: S_REGLAS, 12: S_REGLAS,
};
const resolutor = new Resolutor(40000);

for (let n = 1; n <= NUM_LECCIONES; n++) {
  const v = leccion(n);
  test(`lección ${n}, ${v.titulo}: tiene solución y enseña lo suyo`, () => {
    const r = resolutor.resuelve(v.ancho, v.alto, estadoInicial(v));
    assert.equal(r.estado, 'resuelto');
    const m = motorDe(v);
    let pasa = 0;
    for (const p of r.pasos) { m.paso(p); pasa |= m.sucesos; }
    assert.ok(m.haGanado());
    if (ESPERADO[n]) assert.ok(pasa & ESPERADO[n]!, 'la solución no usa lo que se enseña');
    assert.ok(r.pasos.length <= 24, `se resuelve en ${r.pasos.length} pasos`);
    assert.ok(v.ancho <= 8 && v.alto <= 8);
  });
}
