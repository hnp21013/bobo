// Escribe un lienzo como PNG, para poder mirar los dibujos sin abrir el juego.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { RGB } from '../src/pantalla/colores.ts';
import type { Lienzo } from '../src/pantalla/lienzo.ts';

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function trozo(tipo: string, datos: Buffer): Buffer {
  const cuerpo = Buffer.concat([Buffer.from(tipo, 'latin1'), datos]);
  let c = 0xffffffff;
  for (const b of cuerpo) c = CRC[(c ^ b) & 255]! ^ (c >>> 8);
  const largo = Buffer.alloc(4);
  largo.writeUInt32BE(datos.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE((c ^ 0xffffffff) >>> 0);
  return Buffer.concat([largo, cuerpo, crc]);
}

export function creaPng(l: Lienzo, zoom = 1): Buffer {
  const w = l.ancho * zoom;
  const h = l.alto * zoom;
  const crudo = Buffer.alloc(h * (w + 1));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) crudo[y * (w + 1) + 1 + x] = l.px[Math.floor(y / zoom) * l.ancho + Math.floor(x / zoom)]!;
  }
  const cab = Buffer.alloc(13);
  cab.writeUInt32BE(w, 0);
  cab.writeUInt32BE(h, 4);
  cab.set([8, 3, 0, 0, 0], 8); // 8 bits por píxel, con paleta
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    trozo('IHDR', cab), trozo('PLTE', Buffer.from(RGB.flat())), trozo('IDAT', deflateSync(crudo)), trozo('IEND', Buffer.alloc(0)),
  ]);
}

export const guardaPng = (l: Lienzo, archivo: string, zoom = 1): void => writeFileSync(archivo, creaPng(l, zoom));
