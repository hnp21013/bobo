import { COSA_DIBUJO } from '../src/pantalla/fichas.ts';
import { Lienzo } from '../src/pantalla/lienzo.ts';
import { NADA } from '../src/pantalla/colores.ts';

/** La diagonal atraviesa el centro, incluso con la máscara circular del lanzador. */
export function icono(lado: number, zoom: number, franja: number): Lienzo {
  const l = new Lienzo(lado, lado);
  const centro = lado / 2;
  for (let y = 0; y < lado; y++) {
    const x = Math.round(centro + franja * 2.48 + (centro - y) * .55);
    [10, 14, 12, 13].forEach((c, i) => l.caja(x + (i - 2) * franja, y, franja, 1, c));
  }
  const bobo = COSA_DIBUJO[0]![0]!;
  const a = centro - 8 * zoom;
  const izq = a - zoom;
  // El borde negro separa el amarillo del personaje del amarillo de la banda.
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    if (bobo.px[j * 16 + i] !== NADA)
      l.caja(izq + (i - 1) * zoom, a + (j - 1) * zoom, 3 * zoom, 3 * zoom, 0);
  }
  l.caja(izq + zoom, a + 5 * zoom, 14 * zoom, 7 * zoom, 0);
  l.dibujaGrande(bobo, izq, a, zoom);
  return l;
}
