// La paleta del ZX Spectrum: ocho colores y sus versiones con BRIGHT 1.

export const NEGRO = 0;
export const AZUL = 1;
export const ROJO = 2;
export const MAGENTA = 3;
export const VERDE = 4;
export const CIAN = 5;
export const AMARILLO = 6;
export const BLANCO = 7;
/** Se suma a un color para encenderlo. */
export const BRILLO = 8;
/** Color especial de los dibujos: aquí no se pinta nada. */
export const NADA = 255;
/** Color especial de los dibujos: el que haya elegido cada jugador para su Bobo. */
export const COLOR_BOBO = 254;

// Fuera de la "tele" no manda el Spectrum: la carcasa y las teclas de goma tienen sus propios colores.
export const PLASTICO = 16;
export const PLASTICO_LUZ = 17;
export const PLASTICO_SOMBRA = 18;
export const GOMA = 19;
export const GOMA_LUZ = 20;
export const GOMA_SOMBRA = 21;
export const GOMA_PULSADA = 22;

export const RGB: readonly (readonly [number, number, number])[] = [
  ...Array.from({ length: 16 }, (_, i) => {
    const v = i >= 8 ? 255 : 205;
    return [i & 2 ? v : 0, i & 4 ? v : 0, i & 1 ? v : 0] as const;
  }),
  [27, 27, 32], [58, 58, 67], [14, 14, 17],
  [92, 106, 130], [142, 156, 180], [45, 52, 66], [70, 82, 104],
];

export const css = (color: number): string => {
  const [r, g, b] = RGB[color]!;
  return `rgb(${r} ${g} ${b})`;
};

/** Letras con las que se escriben los colores en los dibujos: minúscula normal, mayúscula con brillo. */
export const LETRA: Readonly<Record<string, number>> = {
  '.': NADA, '*': COLOR_BOBO, n: NEGRO,
  b: AZUL, r: ROJO, m: MAGENTA, g: VERDE, c: CIAN, y: AMARILLO, w: BLANCO,
  B: AZUL + 8, R: ROJO + 8, M: MAGENTA + 8, G: VERDE + 8, C: CIAN + 8, Y: AMARILLO + 8, W: BLANCO + 8,
};
