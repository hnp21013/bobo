import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Lienzo } from '../src/pantalla/lienzo.ts';
import { encuadra, PARPADOS, portada, reflejo, rotulo } from '../src/pantalla/portada.ts';
import { FESTEJO, PROFESOR, RETRATOS } from '../src/pantalla/retratos.ts';
import { icono } from '../herramientas/icono.ts';

/** Como mucho dos colores por bloque, y todos con brillo (o negro). */
function atributos(l: { ancho: number; alto: number; px: Uint8Array }, x0 = 0, y0 = 0, w = l.ancho, h = l.alto, que = ''): void {
  for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) {
    const colores = new Set<number>();
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
      const c = l.px[(y0 + y + j) * l.ancho + x0 + x + i]!;
      colores.add(c === 255 ? 0 : c);
    }
    for (const c of colores) assert.ok(c === 0 || (c >= 9 && c <= 15) || c === 254, `${que}: color ${c}`);
    assert.ok(colores.size <= 2, `${que}: el bloque ${x / 8},${y / 8} tiene ${[...colores].join()}`);
  }
}

test('la ilustración, el rótulo y los retratos respetan los atributos del Spectrum', () => {
  for (const n of [64, 96, 120, 152, 184]) atributos(reflejo(n));
  for (const grande of [true, false]) atributos(rotulo(grande));
  for (const [modo, fotos] of Object.entries(RETRATOS)) for (const d of fotos) atributos(d, 0, 0, 32, 32, `retrato ${modo}`);
  for (const d of PROFESOR) atributos(d, 0, 0, 32, 32, 'profesor');
  for (const d of FESTEJO) atributos(d, 0, 0, 24, 24, 'festejo');
});

test('y los respeta también en movimiento, cargando y con el Bobo de cualquier color', () => {
  for (const [w, h] of [[216, 480], [480, 216], [240, 240], [320, 200]] as const) {
    const e = encuadra(w, h);
    const l = new Lienzo(w, h);
    for (let t = 0; t < 8000; t += 410) {
      portada(l, e, 9 + (t % 7), t, -1, t % 820 === 0);
      atributos(l, e.x, e.y, e.w, e.h, `${w}×${h}, t=${t}`);
    }
    for (let f = 0; f <= 1; f += 0.09) {
      portada(l, e, 13, 420, f, true);
      atributos(l, e.x, e.y, e.w, e.h, `${w}×${h}, carga ${f.toFixed(2)}`);
    }
  }
});

test('la rejilla de la pantalla completa incluye el borde y parte de (0,0)', () => {
  for (const [w, h] of [[234, 507], [507, 234], [216, 480], [480, 216], [320, 200]] as const) {
    const e = encuadra(w, h);
    const l = new Lienzo(Math.ceil(w / 8) * 8, Math.ceil(h / 8) * 8);
    for (const t of [0, 1300, 2470, 3620]) {
      l.borra(1);
      portada(l, e, 14, t, -1, true);
      for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) {
        const colores = new Set<number>();
        for (let j = y; j < y + 8; j++) for (let i = x; i < x + 8; i++) colores.add(l.px[j * l.ancho + i]!);
        assert.ok(colores.size <= 2, `${w}×${h} en ${x},${y}`);
      }
    }
  }
});

test('al pestañear, el ojo se cierra entero: solo queda la raya de las pestañas', () => {
  const lados = new Set<number>();
  for (const [w, h] of [[216, 480], [338, 216], [320, 200], [293, 220], [176, 176]] as const) {
    const e = encuadra(w, h);
    lados.add(e.lado);
    for (const [k, o] of PARPADOS.entries()) {
      const l = new Lienzo(w, h);
      portada(l, e, 14, 2 * o.cada - o.en + 70, -1, true); // en mitad de su pestañeo
      const [cx, cy, rx, ry] = [o.x * e.lado, o.y * e.lado, o.rx * e.lado, o.ry * e.lado];
      for (let i = Math.ceil(cx - rx); i + 1 <= cx + rx; i++) {
        let negros = 0;
        for (let j = Math.floor(cy - ry); j <= cy + ry; j++) {
          if (((i + 0.5 - cx) / rx) ** 2 + ((j + 0.5 - cy) / ry) ** 2 <= 1 && !l.px[(e.y + e.ay + j) * w + e.x + e.ax + i]) negros++;
        }
        assert.ok(negros <= 4, `lámina de ${e.lado}, ojo ${k}, columna ${i}: ${negros} puntos negros`);
      }
    }
  }
  assert.deepEqual([...lados], [184, 152, 120, 96, 64], 'hay que mirar las cinco láminas');
});

test('la portada cabe en cualquier pantalla sin que se pisen sus tres piezas', () => {
  const muescas = [{ arriba: 0, derecha: 0, abajo: 0, izquierda: 0 }, { arriba: 9, derecha: 3, abajo: 6, izquierda: 11 }];
  for (const m of muescas) for (let ancho = 176; ancho <= 640; ancho += 7) for (let alto = 176; alto <= 640; alto += 7) {
    const e = encuadra(ancho, alto, m);
    const r = rotulo(e.grande);
    const que = `${ancho}×${alto}`;
    assert.ok(e.w % 8 === 0 && e.h % 8 === 0, que);
    assert.ok(e.x % 8 === 0 && e.y % 8 === 0, que);
    // Solo si no caben 20 celdas completas puede reducirse el borde exterior.
    const borde = (a: number, b: number) => Math.floor(b / 8) - Math.ceil(a / 8) >= 20 ? 8 : 4;
    const bx = borde(m.izquierda, ancho - m.derecha), by = borde(m.arriba, alto - m.abajo);
    assert.ok(e.x >= m.izquierda + bx && e.y >= m.arriba + by && e.x + e.w <= ancho - m.derecha - bx && e.y + e.h <= alto - m.abajo - by, `${que} se sale del borde`);
    const piezas = [[e.ax, e.ay, e.lado, e.lado], [e.tx, e.ty, r.ancho, r.alto], [e.vx, e.vy, 144, 16]] as const;
    assert.ok(e.lado >= 64, que);
    for (const [k, [x, y, w, h]] of piezas.entries()) {
      assert.ok(x % 8 === 0 && y % 8 === 0, `${que}: la pieza ${k} no está en la rejilla`);
      assert.ok(x >= 0 && y >= 0 && x + w <= e.w && y + h <= e.h, `${que}: la pieza ${k} se sale`);
      for (const [x2, y2, w2, h2] of piezas.slice(k + 1)) {
        assert.ok(x + w <= x2 || x2 + w2 <= x || y + h <= y2 || y2 + h2 <= y, `${que}: la pieza ${k} pisa a otra`);
      }
    }
  }
});

test('al cargar no hay nada al principio y al final está todo', () => {
  const e = encuadra(216, 480);
  const pinta = (f: number) => { const l = new Lienzo(216, 480); portada(l, e, 14, 1000, f, true); return l; };
  const cuenta = (l: Lienzo, vale: (c: number) => boolean) => {
    let n = 0;
    for (let y = e.ay; y < e.h; y++) for (let x = 0; x < e.w; x++) if (vale(l.px[(e.y + y) * l.ancho + e.x + x]!)) n++;
    return n;
  };
  const entera = cuenta(pinta(-1), (c) => c > 0);
  assert.equal(cuenta(pinta(0.1), (c) => c > 0), 0);
  const mitad = pinta(0.6);
  assert.ok(cuenta(mitad, (c) => c > 0) > entera * 0.3);
  assert.equal(cuenta(mitad, (c) => c > 0 && c !== 15), 0, 'los colores llegan después');
  assert.deepEqual(cuenta(pinta(0.99), (c) => c > 0 && c !== 15), cuenta(pinta(-1), (c) => c > 0 && c !== 15));
});

test('el recorte circular del icono conserva las cuatro franjas', () => {
  for (const [l, r] of [[icono(64, 3, 7), 32], [icono(128, 5, 12), 51], [icono(108, 3, 8), 33]] as const) {
    const colores = new Set<number>();
    const c = l.ancho / 2;
    for (let y = -r; y < r; y++) for (let x = -r; x < r; x++) {
      if (Math.hypot(x + 0.5, y + 0.5) < r && x > r / 2) colores.add(l.px[(c + y) * l.ancho + c + x]!);
    }
    for (const tinta of [10, 14, 12, 13]) assert.ok(colores.has(tinta), `${l.ancho}: ${tinta}`);
  }
});
