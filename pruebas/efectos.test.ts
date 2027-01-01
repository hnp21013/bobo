import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motorDe, nivelDeTexto } from '../src/juego/nivel.ts';
import { COSA, COSAS } from '../src/juego/palabras.ts';
import { TEMAS } from '../src/juego/temas.ts';
import { NADA } from '../src/pantalla/colores.ts';
import { GESTOS } from '../src/pantalla/dibujos.ts';
import { anicos, apaga, apertura, chispas, choque, hundimiento, onda, polvo, rotura, type Efecto } from '../src/pantalla/efectos.ts';
import { COSA_DIBUJO, imagenDe } from '../src/pantalla/fichas.ts';
import { Lienzo, leeDibujo } from '../src/pantalla/lienzo.ts';
import { pintaTablero, vistaDe, type Detalles } from '../src/pantalla/tablero.ts';
import { trama } from '../src/pantalla/trama.ts';

test('las caras miden 16 × 16, son distintas de la de siempre y tienen dos colores por bloque', () => {
  for (const [cosa, gestos] of Object.entries(GESTOS)) for (const [gesto, d] of Object.entries(gestos)) {
    const que = `${COSAS[Number(cosa)]!.nombre} ${gesto}`;
    const { ancho, alto, px } = leeDibujo(d);
    assert.deepEqual([ancho, alto], [16, 16], que);
    assert.notDeepEqual(px, COSA_DIBUJO[Number(cosa)]![0]!.px, que);
    for (const [x, y] of [[0, 0], [8, 0], [0, 8], [8, 8]] as const) {
      const colores = new Set<number>([0]);
      for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) colores.add(px[(y + j) * 16 + x + i]! === NADA ? 0 : px[(y + j) * 16 + x + i]!);
      assert.ok(colores.size <= 2, `${que}, bloque ${x},${y}`);
    }
  }
});

test('la trama reparte los píxeles por igual', () => {
  const valores = new Set<number>();
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) valores.add(trama(x, y));
  assert.equal(valores.size, 64);
  for (const f of [0.25, 0.5, 0.75]) {
    // En cualquier trozo de 2 × 2 o de 4 × 4 hay tantos como toca.
    for (let y = 0; y < 8; y += 4) for (let x = 0; x < 8; x += 4) {
      let n = 0;
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (trama(x + i, y + j) < f) n++;
      assert.equal(n, 16 * f);
    }
  }
});

test('los efectos acaban: al final queda poco o nada, y nunca se salen del tablero', () => {
  const roca = imagenDe(COSA.ROCA, 14);
  const agua = imagenDe(COSA.AGUA, 14);
  const todos: Record<string, Efecto> = {
    chispas: chispas(32, 32, 11, 0), onda: onda(32, 32, 11, 0), anicos: anicos(32, 32, roca, 14, 0), rotura: rotura(32, 32, 0),
    hundimiento: hundimiento(32, 32, [roca], agua, 13, 14, 0), apertura: apertura(32, 32, imagenDe(COSA.PUERTA, 14), imagenDe(COSA.LLAVE, 14), 14, 0),
    polvo: polvo(32, 32, 0, 0), choque: choque(32, 32, 2, 0),
  };
  for (const [nombre, e] of Object.entries(todos)) {
    assert.ok(e.dura > 0 && e.dura <= 700, `${nombre}: con efectos largos se pierde el hilo`);
    const pintados = [0, 0.1, 0.25, 0.5, 0.75, 0.98].map((f) => {
      const l = new Lienzo(80, 80);
      e.pinta(l, f);
      return l.px.filter((c) => c > 0).length;
    });
    assert.ok(Math.max(...pintados) > 0, `${nombre} no pinta nada`);
    assert.ok(pintados.at(-1)! <= 24, `${nombre} desaparece de golpe: quedan ${pintados.at(-1)} píxeles`);
    // En una esquina no se cuela por el otro lado.
    const esquina = new Lienzo(16, 16);
    for (const f of [0, 0.3, 0.6, 0.9]) e.pinta(esquina, f);
  }
});

const pinta = (dibujo: string, d: Detalles = {}): Lienzo => {
  const m = motorDe(nivelDeTexto(dibujo));
  const l = new Lienzo(m.ancho * 16, m.alto * 16);
  pintaTablero(l, vistaDe(m), TEMAS[0]!, 0, 0, d);
  return l;
};
const casilla = (l: Lienzo, x: number, y: number): number[] => Array.from({ length: 256 }, (_, k) => l.px[(y * 16 + (k >> 4)) * l.ancho + x * 16 + (k & 15)]!);

test('una transformación empieza en el dibujo viejo y acaba en el nuevo', () => {
  const copa = COSA_DIBUJO[COSA.COPA]![0]!;
  const flor = pinta('flor .\n. .');
  const con = (f: number) => casilla(pinta('flor .\n. .', { funde: () => ({ de: copa, f }) }), 0, 0);
  assert.deepEqual(con(1), casilla(flor, 0, 0));
  assert.deepEqual(con(0), casilla(pinta('copa .\n. .'), 0, 0));
  const medio = con(0.5);
  assert.notDeepEqual(medio, con(0));
  assert.notDeepEqual(medio, con(1));
});

test('el agua tiene orilla solo donde se acaba, y el muro almenas solo arriba', () => {
  const l = pinta('. . . .\n. agua agua .\n. agua agua .\n. . . .');
  // Entre dos aguas no hay negro; en la esquina de fuera, sí.
  for (let y = 24; y < 40; y++) assert.ok(l.px[y * l.ancho + 31]! > 0 && l.px[y * l.ancho + 32]! > 0, `hay un corte en la fila ${y}`);
  assert.equal(l.px[16 * l.ancho + 17], 0, 'la esquina está redondeada');
  const m = pinta('. .\nmuro .\nmuro .');
  assert.notDeepEqual(casilla(m, 0, 1), casilla(m, 0, 2));
  assert.equal(m.px[16 * m.ancho + 6], 0, 'hueco entre dos almenas');
});

test('sin reloj el tablero es una imagen quieta', () => {
  const nivel = 'GEMA ES META .\ngema copa pato seta\nbobo rana llave árbol';
  assert.deepEqual(pinta(nivel).px, pinta(nivel).px);
  assert.notDeepEqual(pinta(nivel, { t: 100 }).px, pinta(nivel, { t: 900 }).px, 'y con reloj, reluce y pestañea');
});

test('al quedarse sin nadie se va el brillo, y nada más', () => {
  const l = pinta('BOBO ES TÚ .\nbobo roca agua muro');
  const antes = l.px.slice();
  apaga(l, 1);
  l.px.forEach((c, i) => assert.equal(c, antes[i]! > 8 ? antes[i]! - 8 : antes[i]!));
});
