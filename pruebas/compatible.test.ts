// El juego tiene que ir también en móviles viejos. esbuild traduce la sintaxis moderna, pero no añade los
// métodos que les faltan: si se cuela uno, el juego entero deja de funcionar ahí y en un móvil nuevo no se nota.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

/** Lo que no existe en Chrome 80, que es lo más viejo que se admite en `construir.ts`. */
const NUEVOS = /\.(at|findLast|findLastIndex|replaceAll|toSorted|toReversed|toSpliced|hasOwn|groupBy|any|randomUUID|isSubsetOf|union|intersection|difference)\(|\b(structuredClone|WeakRef|OffscreenCanvas|Iterator)\b/;

test('no se usa nada que falte en los móviles viejos', () => {
  const src = new URL('../src/', import.meta.url);
  const archivos = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts'));
  assert.ok(archivos.length > 25);
  for (const f of archivos) {
    readFileSync(new URL(f.replaceAll('\\', '/'), src), 'utf8').split('\n').forEach((linea, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(linea)) return;
      const m = NUEVOS.exec(linea);
      assert.ok(!m, `${f}:${i + 1} usa ${m?.[0]} y Chrome 80 no lo tiene: ${linea.trim()}`);
    });
  }
});
