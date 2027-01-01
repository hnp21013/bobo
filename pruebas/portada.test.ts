import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Lienzo } from '../src/pantalla/lienzo.ts';
import { composicion, portada, reflejo, rotulo } from '../src/pantalla/portada.ts';
import { icono } from '../herramientas/icono.ts';

function atributos(l: Lienzo) {
  for (let y = 0; y < l.alto; y += 8) for (let x = 0; x < l.ancho; x += 8) {
    const colores = new Set<number>();
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
      const c = l.px[(y + j) * l.ancho + x + i]!;
      assert.ok(c === 0 || (c >= 9 && c <= 15));
      colores.add(c);
    }
    assert.ok(colores.size <= 2, `Celda ${x},${y} en ${l.ancho}×${l.alto}`);
  }
}

test('la ilustración y el rótulo respetan los atributos del Spectrum', () => {
  for (const n of [64, 96, 120, 152, 184]) atributos(reflejo(n));
  for (const grande of [true, false]) atributos(rotulo(grande));
  for (const [w, h] of [[184, 448], [448, 184], [184, 184], [304, 184]]) {
    for (const carga of [-1, 0, .52, .9]) {
      const l = new Lienzo(w!, h!);
      portada(l, 0, 0, w!, h!, 13, 420, carga, true);
      atributos(l);
    }
  }
});

test('la portada cabe en el área útil sin solapar las tres piezas', () => {
  for (let w = 144; w <= 640; w += 8) for (let h = 144; h <= 640; h += 8) {
    const { titulo, lado, cx, ty, ax, ay, aviso } = composicion(w, h);
    const radio = Math.max(72, titulo.ancho / 2);
    assert.ok(cx >= radio && cx + radio <= w && ty >= 0 && aviso + 16 <= h);
    assert.ok(lado > 0 && ax >= 0 && ay >= 0 && ax + lado <= w && ay + lado <= h);
    assert.ok(ty + titulo.alto <= aviso);
    assert.ok(cx + radio <= ax || (ty + titulo.alto <= ay && ay + lado <= aviso), `${w}×${h}`);
  }
});

test('el recorte circular conserva las cuatro franjas', () => {
  for (const [l, r] of [[icono(64, 3, 7), 32], [icono(128, 5, 12), 51], [icono(108, 3, 8), 33]] as const) {
    const colores = new Set<number>();
    const c = l.ancho / 2;
    for (let y = -r; y < r; y++) for (let x = -r; x < r; x++) {
      if (Math.hypot(x + .5, y + .5) < r && x > r / 2)
        colores.add(l.px[(c + y) * l.ancho + c + x]!);
    }
    for (const tinta of [10, 14, 12, 13]) assert.ok(colores.has(tinta), `${l.ancho}: ${tinta}`);
  }
});
