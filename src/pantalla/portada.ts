import { Lienzo } from './lienzo.ts';
import { laminas } from './reflejo.ts';

const cache = new Map<number, Lienzo>();

/** Una tinta sobre negro por cada 8×8. La tinta amarilla corresponde al jugador. */
export function reflejo(lado: number): Lienzo {
  const copia = cache.get(lado);
  if (copia) return copia;
  const l = new Lienzo(lado, lado);
  const datos = laminas[lado]!.replace(/\s/g, '');
  let p = 0;
  for (let y = 0; y < lado; y += 8) for (let x = 0; x < lado; x += 8) {
    const color = 8 + Number(datos[p++]);
    for (let j = 0; j < 8; j++) {
      const bits = parseInt(datos.slice(p, p + 2), 16);
      p += 2;
      for (let i = 0; i < 8; i++) if (bits & (128 >> i)) l.punto(x + i, y + j, color);
    }
  }
  cache.set(lado, l);
  return l;
}

// Letras de imprenta talladas a mano. El relieve empieza en una fila de atributos nueva.
const B = [
  '############....',
  '##############..',
  '##.........####.',
  '##.############.',
  '##.###....######',
  '######....######',
  '######....#####.',
  '##############..',
  '#############...',
  '###############.',
  '######....######',
  '######....######',
  '######....######',
  '######....######',
  '###############.',
  '##############..',
  '############....',
];
const O = [
  '....########....',
  '..############..',
  '.###.......####.',
  '.##.###########.',
  '##.###....######',
  '##.###....######',
  '######....######',
  '######....######',
  '######....######',
  '######....######',
  '######....######',
  '######....######',
  '######....######',
  '.##############.',
  '.##############.',
  '..############..',
  '....########....',
];

export function rotulo(grande: boolean): Lienzo {
  const l = new Lienzo(grande ? 160 : 112, grande ? 80 : 56);
  const paso = l.ancho / 4;
  const fin = grande ? 40 : 24;
  const ancho = paso - 4;
  const alto = fin - 2;
  for (const [k, letra] of [B, O, B, O].entries()) {
    for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
      const fila = letra[Math.floor(y * 17 / alto)]!;
      if (fila[Math.floor(x * 16 / ancho)] !== '#') continue;
      const xx = k * paso + 1 + x;
      const yy = 2 + y;
      l.punto(xx, yy, 14);
      if (yy >= fin - 9) {
        for (let j = 2; j <= 7; j++) {
          if (yy + j >= fin + 1 && (j < 6 || (x + j) % 2 === 0))
            l.punto(xx + 2, yy + j, 10);
        }
      }
    }
  }
  const y = fin + 8;
  const z = grande ? 2 : 1;
  const x = grande ? 96 : 64;
  l.texto('ERES', x - 40 * z, y + (grande ? 12 : 10), 15, z);
  l.caja(x, y, 24 * z, grande ? 32 : 24, 11);
  l.texto('TÚ', x + 5 * z, y + (grande ? 12 : 10), 15, z);
  return l;
}

const titulos = [rotulo(true), rotulo(false)];
const rejilla = (n: number) => 8 * Math.floor(n / 8);

/** Se mide el hueco seguro en celdas completas. En horizontal el aviso va bajo el título. */
export function composicion(w: number, h: number) {
  const horizontal = w >= 256 && (w >= h * 1.24 || h < 224);
  const grande = w >= 160 && (horizontal ? w >= 320 : h >= 248);
  const titulo = titulos[grande ? 0 : 1]!;
  const limite = horizontal ? Math.min(h, w - Math.max(titulo.ancho, 144) - 8)
    : Math.min(w, h - titulo.alto - (h < 152 ? 24 : 32));
  const lado = [184, 152, 120, 96, 64].find(n => n <= limite) ?? 0;
  const espacio = horizontal ? w - lado : h - lado - titulo.alto - 16;
  const aire = rejilla(espacio / 4);
  const margen = horizontal ? rejilla((espacio - Math.max(titulo.ancho, 144)) / 3) : 0;
  const cx = horizontal ? margen + Math.max(titulo.ancho, 144) / 2 : rejilla(w / 2);
  const ty = horizontal ? Math.max(0, rejilla((h - titulo.alto - 40) / 2)) : aire;
  const ay = horizontal ? rejilla((h - lado) / 2) : rejilla((h + titulo.alto - 16 - lado) / 2);
  const ax = horizontal ? w - lado - margen : rejilla((w - lado) / 2);
  const aviso = horizontal ? ty + titulo.alto + 24 : h - aire - 16;
  return { titulo, lado, cx, ty, ax, ay, aviso };
}

export function portada(l: Lienzo, x: number, y: number, w: number, h: number,
                        color: number, tiempo: number, carga: number, pulso: boolean): void {
  const { titulo, lado, cx, ty, ax, ay, aviso } = composicion(w, h);
  l.dibuja(titulo, x + cx - titulo.ancho / 2, y + ty);
  if (lado) {
    const d = reflejo(lado);
    for (let j = 0; j < lado; j++) {
      // La cinta recupera el color por filas de atributos.
      const mono = carga >= 0 && Math.floor(j / 8) >= (carga - .24) * lado / 4;
      for (let i = 0; i < lado; i++) {
        const c = d.px[j * lado + i]!;
        if (c < 9) continue;
        const estrella = c === 15 && j < lado * .25 && i < lado * .51;
        if (estrella && (Math.floor(tiempo / 200) + (i >> 3) + (j >> 3)) % 13 === 0) continue;
        l.punto(x + ax + i, y + ay + j, mono ? 15 : c === 14 ? color : c);
      }
    }
  }
  if (carga >= 0) l.centrado('CARGANDO...', x + cx, y + aviso + 5, 15);
  else {
    l.caja(x + cx - 72, y + aviso, 144, 16, pulso ? 14 : 0);
    l.centrado('TOCA PARA EMPEZAR', x + cx, y + aviso + 5, pulso ? 0 : 14);
  }
}
