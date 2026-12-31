import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NUM_LECCIONES, leccion } from '../src/juego/escuela.ts';
import { estadoInicial, motorDe } from '../src/juego/nivel.ts';
import { Resolutor } from '../src/juego/resolutor.ts';
import { mideSolucion } from '../src/juego/generador/medida.ts';

// Qué tiene que pasar en la solución de cada lección para que enseñe lo que dice enseñar.
const ESPERADO: Record<number, Partial<Record<'reglas' | 'empujones' | 'hundidos' | 'abiertos' | 'transformas', number>>> = {
  3: { empujones: 1 }, 4: { reglas: 1 }, 5: { reglas: 1 }, 6: { hundidos: 1 }, 7: { abiertos: 1 },
  8: { reglas: 1 }, 9: { reglas: 1 }, 10: { transformas: 1 }, 11: { reglas: 1 }, 12: { reglas: 1 },
};

for (let n = 1; n <= NUM_LECCIONES; n++) {
  const v = leccion(n);
  test(`lección ${n}, ${v.titulo}: tiene solución y enseña lo suyo`, () => {
    const m = motorDe(v);
    const r = new Resolutor(m).resuelve(estadoInicial(v), 40000);
    assert.equal(r.estado, 'resuelto');
    const medida = mideSolucion(m, estadoInicial(v), r, r.nodos);
    for (const [k, min] of Object.entries(ESPERADO[n] ?? {})) {
      assert.ok(medida[k as 'reglas'] >= min!, `${k}: ${medida[k as 'reglas']}`);
    }
    assert.ok(r.pasos.length <= 20, `se resuelve en ${r.pasos.length} pasos`);
    assert.ok(v.ancho <= 8 && v.alto <= 8);
  });
}
