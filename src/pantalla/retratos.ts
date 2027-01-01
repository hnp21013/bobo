// Bobo en persona: retratos de 32 × 32 para el menú, los carteles y las explicaciones. Las piezas están
// colocadas en la rejilla de 8 × 8 para que cada bloque tenga dos colores y no más, como en las fichas.

import { AMARILLO, BRILLO, NADA, ROJO, VERDE } from './colores.ts';
import { COSA_DIBUJO } from './fichas.ts';
import { Lienzo, leeDibujo, type Dibujo } from './lienzo.ts';

const BOBO = `
.........***............
..........***...........
..........****..........
........********........
......************......
....****************....
...******************...
..********************..
..***......*****....**..
..**........***......*..
..**........***......*..
..**..***...***..**..*..
..**..***...***..**..*..
..**..***...***......*..
..**........***......*..
..***......*****....**..
..********************..
..***..............***..
...****..........****...
....****.******.****....
.....*****.**.*****.....
......****....****......
.....*****....*****.....
....******....******....`;

/** El mismo Bobo, cambiando algunas filas. Las cuatro primeras son el mechón. */
const con = (filas: Record<number, string>, color = '*'): Dibujo =>
  leeDibujo(BOBO.trim().split('\n').map((f, i) => filas[i] ?? f).join('\n').replaceAll('*', color));

const CALVO = { 0: '.'.repeat(24), 1: '.'.repeat(24), 2: '.'.repeat(24), 3: '.'.repeat(24) };
const PARPADEA = {
  8: '..********************..', 9: '..********************..', 10: '..********************..',
  11: '..**........***......*..', 12: '..***......*****....**..', 13: '..********************..',
  14: '..********************..', 15: '..********************..',
};
const CONTENTO = {
  8: '..********************..', 9: '..****....******...***..', 10: '..***......****.....**..',
  11: '..**...**...***..*...*..', 12: '..**..****..***.***..*..', 13: '..********************..',
  14: '..********************..', 15: '..********************..',
  16: '..***..............***..', 17: '..***..............***..', 18: '...***............***...',
  19: '....***..........***....', 20: '.....****......****.....',
};
const GAFAS = {
  8: '..**......****......**..',
  9: '..*.******.**.******.*..',
  10: '..*.**..**.**.**..**.*..',
  11: '..*.**..**....**..**.*..',
  12: '..*.******....******.*..',
  13: '..*.******.**.******.*..',
  14: '..*.******.**.******.*..',
  15: '..**......****......**..',
};
/** Con las gafas puestas, mirando hacia abajo. */
const GAFAS_ABAJO = { ...GAFAS, 10: GAFAS[9], 11: '..*.******....******.*..', 12: '..*.**..**....**..**.*..', 13: '..*.**..**.**.**..**.*..' };
const PENSANDO = {
  9: '..**..***...***..**..*..', 10: '..**..***...***..**..*..', 11: '..**..***...***......*..',
  12: '..**........***......*..', 13: '..**........***......*..',
  17: '..********************..', 18: '...*****......******....', 19: '....****************....', 20: '.....****....*****......',
};
const MALVADO = {
  ...CALVO,
  8: '..**..**************.*..',
  9: '..**....**********...*..',
  10: '..**......*****......*..',
  11: '..**..**...****..**..*..',
  12: '..**..**...****..**..*..',
  13: '..**.......****......*..',
  14: '..***.....******....**..',
  15: '..********************..',
  16: '..**................**..',
  17: '..***.**.**..**.**.***..',
  18: '...***............***...',
};

const BIRRETE = `
...........CC...........
.......CCCCCCCCCC.......
...CCCCCCCCCCCCCCCCCC...
CCCCCCCCCCCCCCCCCCCCCCCC
...CCCCCCCCCCCCCCCCCC..C
.......CCCCCCCCCC......C
.......CCCCCCCCCC.....CC
.......CCCCCCCCCC.....CC`;
const BIRRETE2 = BIRRETE.replace(/C\n\.{7}(C+)\.{6}C\n\.{7}C+\.{5}CC\n\.{7}C+\.{5}CC$/, '.\n.......$1.....CC\n.......$1....CC.\n.......$1.......');

const FLOR = `
..MM.MM.
.MMM.MMM
.MM...MM
...MMM..
.MM...MM
.MMM.MMM
..MM.MM.
........
....G...
....G...
....G.GG
.GG.GGGG
GGGGGGG.
.GGGG...
....G...
....G...
....G...
....G...
...GG...
...G....
...G....
...G....`;
const TALLO2 = FLOR.split('\n').map((f, i) => (i > 0 && i < 9 ? `.${f.slice(0, 7)}` : f)).join('\n');

const PATO = `
.........................WWWW...
........................WWWWWW..
........................WW.WWW..
........................WW.WWWWW
........................WWWWWWW.
........................WWWWWWWW
.........................WWWWW..
.........................WWWW...
W......................WWWWWW...
WW...................WWWWWWWW...
WWWWWWWWWWWWWWWWWWWWWWWWWWWWW...
WWWWWWWWWWWWWWWWWWWWWWWWWWWWW...
.WWWWWW............WWWWWWWWW....
.WWWWWWW.WWWWWWWWWWWWWWWWWWW....
..WWWWWWW.WWWWWWWWWWWWWWWWW.....
..WWWWWWWW.........WWWWWWWW.....
...WWWWWWWWWWWWWWWWWWWWWWW......
....WWWWWWWWWWWWWWWWWWWWW.......
......WWWWWWWWWWWWWWWWW.........
..........WW......WW............
..........WW......WW............
..........WWWW....WWWW..........
................................
................................`;
const PATO2 = PATO.replace(/\.{10}WW\.{6}WW\.{12}\n\.{10}WWWW\.{4}WWWW\.{10}/, '........WW.........WW...........\n........WWWW.......WWWW.........');

const INTERROGACION = `
..CCCC..
.CCCCCC.
CCC..CCC
CC....CC
.....CCC
....CCC.
...CCC..
...CC...
...CC...
........
...CC...
...CC...`;

const BOMBILLA = `
..YYYY..
.YYYYYY.
YY.YYYYY
Y.YYYYYY
YYYYYYYY
YYYYYYYY
.YYYYYY.
..YYYY..
..Y..Y..
..YYYY..
........
..YYYY..
...YY...`;

const CUERNOS = `
.YY..................YY.
.YY..................YY.
.YYY................YYY.
.YYY................YYY.
..YYYY............YYYY..
...YYYY..........YYYY...
....YYYY........YYYY....`;

const TRIDENTE = `
Y..YY..Y
Y..YY..Y
Y..YY..Y
YY.YY.YY
.YYYYYY.
..YYYY..
...YY...
...YY...
...YY...
...YY...
...YY...
...YY...
...YY...
...YY...
...YY...
...YY...
...YY...
...YY...
...YY...
...YY...`;

type Pieza = readonly [Dibujo | string, x: number, y: number];
const compone = (...piezas: Pieza[]): Dibujo => {
  const l = new Lienzo(32, 32);
  l.borra(NADA);
  for (const [d, x, y] of piezas) {
    const { ancho, alto, px } = typeof d === 'string' ? leeDibujo(d) : d;
    for (let j = 0; j < alto; j++) for (let i = 0; i < ancho; i++) if (px[j * ancho + i] !== NADA) l.punto(x + i, y + j, px[j * ancho + i]!);
  }
  return { ancho: 32, alto: 32, px: l.px };
};
const letra = (c: string, color: number): Dibujo => {
  const l = new Lienzo(8, 8);
  l.borra(NADA);
  l.texto(c, 1, 0, color);
  return l;
};

const pequeno = COSA_DIBUJO[0]!;
const [A, B, C] = [letra('A', ROJO + BRILLO), letra('B', AMARILLO + BRILLO), letra('C', VERDE + BRILLO)];

/** Dos fotogramas por cada modo de juego, del -1 (la escuela) al 4. */
export const RETRATOS: Record<number, readonly Dibujo[]> = {
  [-1]: [
    compone([con(CALVO), 0, 4], [BIRRETE, 0, 0], [A, 24, 8], [B, 24, 16]),
    compone([con({ ...CALVO, ...PARPADEA }), 0, 4], [BIRRETE2, 0, 0], [A, 24, 8], [B, 24, 16], [C, 24, 24]),
  ],
  0: [compone([con({}), 0, 4], [FLOR, 24, 9]), compone([con(CONTENTO), 0, 4], [TALLO2, 24, 9])],
  1: [compone([pequeno[0]!, 6, 0], [PATO, 0, 8]), compone([pequeno[1]!, 6, 0], [PATO2, 0, 8])],
  2: [compone([con(PENSANDO), 0, 4], [INTERROGACION, 24, 2]), compone([con(PENSANDO), 0, 4], [INTERROGACION, 24, 0])],
  3: [compone([con(GAFAS), 0, 4], [BOMBILLA, 24, 1]), compone([con(GAFAS_ABAJO), 0, 4])],
  4: [compone([con(MALVADO, 'R'), 0, 4], [CUERNOS, 0, 1], [TRIDENTE, 24, 10]), compone([con(MALVADO, 'R'), 0, 4], [CUERNOS, 0, 1], [TRIDENTE, 24, 7])],
};

/** Bobo dando saltos de alegría: en el suelo y en el aire. */
export const FESTEJO: readonly Dibujo[] = [
  con({}),
  con({ ...CONTENTO, 21: '....*****....*****......', 22: '...*****......*****.....', 23: '..******......******....' }),
];

/** Bobo con sus gafas, que explica las palabras nuevas señalándolas. */
export const PROFESOR: readonly Dibujo[] = [
  compone([con(GAFAS), 0, 4]),
  compone([con({ ...GAFAS, 18: '...***............***...', 19: '....****......****......' }), 0, 4]),
];
