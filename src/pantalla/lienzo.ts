// Una pantalla de pocos píxeles, con un número de color (0..15) en cada uno, como la memoria de vídeo
// de un ordenador de 8 bits. No depende del navegador, así que también se puede usar en las pruebas.

import { COLOR_BOBO, LETRA, NADA, NEGRO } from './colores.ts';
import { FINA, GRUESA, type Letra } from './letras.ts';

/** Un dibujo ya leído: colores por píxel. */
export interface Dibujo {
  ancho: number;
  alto: number;
  px: Uint8Array;
}

export function leeDibujo(texto: string): Dibujo {
  const filas = texto.trim().split('\n');
  const ancho = filas[0]!.length;
  const px = new Uint8Array(ancho * filas.length);
  filas.forEach((f, y) => {
    if (f.length !== ancho) throw new Error(`Fila ${y} de ${f.length} píxeles, y no ${ancho}: ${f}`);
    [...f].forEach((c, x) => {
      const color = LETRA[c];
      if (color === undefined) throw new Error(`Color desconocido "${c}"`);
      px[y * ancho + x] = color;
    });
  });
  return { ancho, alto: filas.length, px };
}

export interface ComoPintar {
  /** Color que sustituye al del Bobo. */
  bobo?: number;
  /** Pinta todo el dibujo de un solo color. */
  tinta?: number;
  /** Reflejado de izquierda a derecha. */
  espejo?: boolean;
  /** Cuartos de vuelta en el sentido de las agujas del reloj. */
  giro?: number;
  /** Solo las primeras filas, para que algo aparezca o se hunda poco a poco. */
  filas?: number;
}

export class Lienzo {
  readonly ancho: number;
  readonly alto: number;
  readonly px: Uint8Array;

  constructor(ancho: number, alto: number) {
    this.ancho = ancho;
    this.alto = alto;
    this.px = new Uint8Array(ancho * alto);
  }

  borra(color = NEGRO): void {
    this.px.fill(color);
  }

  punto(x: number, y: number, color: number): void {
    if (x >= 0 && y >= 0 && x < this.ancho && y < this.alto) this.px[y * this.ancho + x] = color;
  }

  caja(x: number, y: number, w: number, h: number, color: number): void {
    const x0 = Math.max(0, x);
    const x1 = Math.min(this.ancho, x + w);
    for (let j = Math.max(0, y); j < Math.min(this.alto, y + h); j++) {
      if (x1 > x0) this.px.fill(color, j * this.ancho + x0, j * this.ancho + x1);
    }
  }

  marco(x: number, y: number, w: number, h: number, color: number, grueso = 1): void {
    this.caja(x, y, w, grueso, color);
    this.caja(x, y + h - grueso, w, grueso, color);
    this.caja(x, y, grueso, h, color);
    this.caja(x + w - grueso, y, grueso, h, color);
  }

  dibuja(d: Dibujo, x: number, y: number, como: ComoPintar = {}): void {
    const { bobo = 14, tinta, espejo = false, giro = 0, filas = d.alto } = como;
    for (let j = 0; j < Math.min(d.alto, filas); j++) {
      for (let i = 0; i < d.ancho; i++) {
        let sx = espejo ? d.ancho - 1 - i : i;
        let sy = j;
        for (let g = 0; g < giro; g++) [sx, sy] = [sy, d.ancho - 1 - sx];
        const c = d.px[sy * d.ancho + sx]!;
        if (c === NADA) continue;
        this.punto(x + i, y + j, tinta ?? (c === COLOR_BOBO ? bobo : c));
      }
    }
  }

  /** El mismo dibujo con los píxeles más gordos. */
  dibujaGrande(d: Dibujo, x: number, y: number, zoom: number, como: ComoPintar = {}): void {
    const { bobo = 14, espejo = false } = como;
    for (let j = 0; j < d.alto; j++) {
      for (let i = 0; i < d.ancho; i++) {
        const c = d.px[j * d.ancho + (espejo ? d.ancho - 1 - i : i)]!;
        if (c !== NADA) this.caja(x + i * zoom, y + j * zoom, zoom, zoom, c === COLOR_BOBO ? bobo : c);
      }
    }
  }

  /** Solo los píxeles del dibujo que diga `cuales`, que recibe su sitio en el lienzo. */
  dibujaTramado(d: Dibujo, x: number, y: number, cuales: (x: number, y: number) => boolean, como: ComoPintar = {}): void {
    const { bobo = 14, tinta, espejo = false } = como;
    for (let j = 0; j < d.alto; j++) {
      for (let i = 0; i < d.ancho; i++) {
        const c = d.px[j * d.ancho + (espejo ? d.ancho - 1 - i : i)]!;
        if (c !== NADA && cuales(x + i, y + j)) this.punto(x + i, y + j, tinta ?? (c === COLOR_BOBO ? bobo : c));
      }
    }
  }

  /** El dibujo aplastado o estirado hasta ocupar w × h, repitiendo o saltándose filas y columnas. */
  dibujaEstirado(d: Dibujo, x: number, y: number, w: number, h: number, como: ComoPintar = {}): void {
    const { bobo = 14, tinta, espejo = false } = como;
    for (let j = 0; j < h; j++) {
      const sy = Math.min(d.alto - 1, Math.floor(((j + 0.5) * d.alto) / h));
      for (let i = 0; i < w; i++) {
        const sx = Math.min(d.ancho - 1, Math.floor(((i + 0.5) * d.ancho) / w));
        const c = d.px[sy * d.ancho + (espejo ? d.ancho - 1 - sx : sx)]!;
        if (c !== NADA) this.punto(x + i, y + j, tinta ?? (c === COLOR_BOBO ? bobo : c));
      }
    }
  }

  /** Cambia la tinta por el papel, como el FLASH, y de paso le da ese color a lo que no sea negro. */
  invierte(x: number, y: number, w: number, h: number, color: number): void {
    const papel = this.px[(y + 1) * this.ancho + x + 2];
    for (let j = Math.max(0, y); j < Math.min(this.alto, y + h); j++) {
      for (let i = Math.max(0, x); i < Math.min(this.ancho, x + w); i++) {
        const k = j * this.ancho + i;
        this.px[k] = (this.px[k] === papel) === (papel === NEGRO) ? color : NEGRO;
      }
    }
  }

  letra(l: Letra, x: number, y: number, color: number, zoomX = 1, zoomY = zoomX): void {
    l.filas.forEach((bits, j) => {
      for (let i = 0; i < l.ancho; i++) {
        if (bits & (1 << (l.ancho - 1 - i))) this.caja(x + i * zoomX, y + j * zoomY, zoomX, zoomY, color);
      }
    });
  }

  /** Escribe con la letra gruesa, 8 píxeles por letra. Las tildes ocupan tres píxeles por encima. */
  texto(s: string, x: number, y: number, color: number, zoom = 1): void {
    let cx = x;
    for (const c of s) {
      const base = SIN_TILDE[c] ?? c;
      const l = GRUESA.get(base);
      if (l) this.letra(l, cx, y, color, zoom);
      if (base !== c) this.tilde(TILDE_GRUESA[c]!, cx, y, color, zoom);
      cx += 8 * zoom;
    }
  }

  centrado(s: string, cx: number, y: number, color: number, zoom = 1): void {
    this.texto(s, Math.round(cx - (anchoTexto(s) * zoom - 2 * zoom) / 2), y, color, zoom);
  }

  /** Escribe con la letra fina, de ancho variable. */
  fina(s: string, x: number, y: number, color: number): void {
    let cx = x;
    for (const c of s) {
      const base = SIN_TILDE[c] ?? c;
      const l = FINA.get(base);
      if (l) this.letra(l, cx, y, color);
      if (base !== c) this.tilde(TILDE_FINA[c]!, cx, y, color, 1);
      cx += (l?.ancho ?? 2) + 1;
    }
  }

  private tilde(filas: readonly string[], x: number, y: number, color: number, zoom: number): void {
    filas.forEach((f, j) => [...f].forEach((p, i) => {
      if (p === '#') this.caja(x + i * zoom, y + (j - 3) * zoom, zoom, zoom, color);
    }));
  }
}

const SIN_TILDE: Readonly<Record<string, string>> = { Á: 'A', É: 'E', Í: 'I', Ó: 'O', Ú: 'U', Ü: 'U', Ñ: 'N' };
const AGUDA = ['...##', '..##.'];
const TILDE_GRUESA: Readonly<Record<string, readonly string[]>> = {
  Á: AGUDA, É: AGUDA, Í: AGUDA, Ó: AGUDA, Ú: AGUDA, Ü: ['', '##..##'], Ñ: ['.##..#', '#..##.'],
};
const AGUDITA = ['..#', '.#.'];
const TILDE_FINA: Readonly<Record<string, readonly string[]>> = {
  Á: AGUDITA, É: AGUDITA, Í: AGUDITA, Ó: AGUDITA, Ú: AGUDITA, Ü: ['', '#..#'], Ñ: ['.#.#', '#.#.'],
};

export const anchoTexto = (s: string): number => [...s].length * 8;
export const anchoFina = (s: string): number => [...s].reduce((n, c) => n + (FINA.get(SIN_TILDE[c] ?? c)?.ancho ?? 2) + 1, -1);

/** Parte un texto en renglones de como mucho `letras` letras, sin cortar palabras. */
export function renglones(s: string, letras: number): string[] {
  const lista: string[] = [];
  let actual = '';
  for (const palabra of s.split(' ')) {
    if (actual && [...actual].length + 1 + [...palabra].length > letras) {
      lista.push(actual);
      actual = palabra;
    } else {
      actual = actual ? `${actual} ${palabra}` : palabra;
    }
  }
  if (actual) lista.push(actual);
  return lista;
}
