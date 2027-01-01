// Los dibujos, de 16 × 16. Cada letra es un color (ver colores.ts) y el punto es transparente.
// Como en el Spectrum, cada bloque de 8 × 8 usa como mucho dos colores. Hay una prueba que lo vigila.
// Si hay varios fotogramas, se turnan.

import { COSA } from '../juego/palabras.ts';

export const DIBUJOS: Record<number, readonly string[]> = {
  // Quieto, a medio paso y parpadeando.
  [COSA.BOBO]: [`
.......**.......
........**......
......****......
...**********...
..************..
.**....****..**.
.*......**....*.
.*..**..**.*..*.
.*..**..**....*.
.**....****..**.
.**************.
.***........***.
..***.****.***..
...***.**.***...
....***..***....
...****..****...`, `
................
........**......
.......**.......
......****......
...**********...
..************..
.**....****..**.
.*......**....*.
.*..**..**.*..*.
.*..**..**....*.
.**....****..**.
.**************.
.***........***.
..***.****.***..
...***.**.****..
..****....***...`, `
.......**.......
........**......
......****......
...**********...
..************..
.**************.
.**************.
.*......**....*.
.**....****..**.
.**************.
.**************.
.***........***.
..***.****.***..
...***.**.***...
....***..***....
...****..****...`],

  [COSA.PATO]: [`
................
........WWWW....
.......WWWWWW...
.......WWW.WW...
.......WWWWWWWWW
.......WWWWWW...
........WWWWWWW.
.W......WWWWW...
.WW....WWWWWW...
.WWWWWWWWWWWWW..
.WWWWW.....WWW..
.WWWWWWWWW.WWW..
..WWWW....WWWW..
...WWWWWWWWWW...
.....WW..WW.....
.....WWW.WWW....`, `
................
................
........WWWW....
.......WWWWWW...
.......WWW.WW...
.......WWWWWWWWW
.......WWWWWW...
........WWWWWWW.
.W.....WWWWWW...
.WWW..WWWWWWWW..
.WWWWWWWWWWWWW..
.WWWWW.....WWW..
.WWWWWWWWW.WWW..
..WWW.....WWW...
...WWWWWWWWW....
....WWW.WWW.....`],

  [COSA.RANA]: [`
................
................
..GGG......GGG..
.GG.GG....GG.GG.
.G...GGGGGG...G.
.GG.GGGGGGGG.GG.
.GGGGGGGGGGGGGG.
.G............G.
.GG.GGGGGGGG.GG.
..GG........GG..
...GGGGGGGGGG...
.GG.GGGGGGGG.GG.
GGGG.GGGGGG.GGGG
GG.GG.GGGG.GG.GG
G...GG.GG.GG...G
GGG.GGG..GGG.GGG`, `
................
................
................
..GGG......GGG..
.GG.GG....GG.GG.
.G...GGGGGG...G.
.GG.GGGGGGGG.GG.
.GGGGGGGGGGGGGG.
.G............G.
.GG.GGGGGGGG.GG.
..GG........GG..
GGG.GGGGGGGG.GGG
GGGG.GGGGGG.GGGG
GG.GG.GGGG.GG.GG
G...GG.GG.GG...G
GGG.GGG..GGG.GGG`],

  [COSA.ROBOT]: [`
.......CC.......
.......CC.......
..CCCCCCCCCCCC..
..C..........C..
..C.CCC..CCC.C..
C.C.C.C..C.C.C.C
C.C.CCC..CCC.C.C
C.C..........C.C
..C.CCCCCCCC.C..
..C.C.C..C.C.C..
..CCCCCCCCCCCC..
.....CCCCCC.....
..CCCC.CC.CCCC..
..C..CCCCCC..C..
.....CC..CC.....
....CCC..CCC....`, `
................
......C..C......
..CCCCCCCCCCCC..
..C..........C..
..C.CCC..CCC.C..
C.C.C.C..C.C.C.C
C.C.CCC..CCC.C.C
C.C..........C.C
..C.CCCCCCCC.C..
..C.C.C..C.C.C..
..CCCCCCCCCCCC..
.....CCCCCC.....
..CCCC.CC.CCCC..
..C..CCCCCC..C..
.....CC..CC.....
...CCC....CCC...`],

  [COSA.MURO]: [`
rrrrrrr.rrrrrrr.
rrrrrrr.rrrrrrr.
rrrrrrr.rrrrrrr.
................
rrr.rrrrrrr.rrrr
rrr.rrrrrrr.rrrr
rrr.rrrrrrr.rrrr
................
rrrrrrr.rrrrrrr.
rrrrrrr.rrrrrrr.
rrrrrrr.rrrrrrr.
................
rrr.rrrrrrr.rrrr
rrr.rrrrrrr.rrrr
rrr.rrrrrrr.rrrr
................`],

  [COSA.SETO]: [`
...ggg..gggg.g..
.ggggggggg.gggg.
gggg.gggggggggg.
gg.ggggg.ggg.ggg
ggggg.ggggggg.gg
.ggg.gggg.gggggg
gggggggg.ggggg.g
gg.gg.gggggg.ggg
ggggg.ggg.ggggg.
g.gggggg.gggg.gg
ggg.ggg.ggg.gggg
.gg.g.gggg.ggg.g
gg.ggg.g.gg.g.gg
g.g.g.gg.g.gg.g.
.g.gg.g.gg.g.gg.
..g..g.gg.g.g...`],

  [COSA.VALLA]: [`
.y...y...y...y..
yyy.yyy.yyy.yyy.
yyy.yyy.yyy.yyy.
yyy.yyy.yyy.yyy.
yyyyyyyyyyyyyyyy
yyyyyyyyyyyyyyyy
yyy.yyy.yyy.yyy.
yyy.yyy.yyy.yyy.
yyy.yyy.yyy.yyy.
yyy.yyy.yyy.yyy.
yyyyyyyyyyyyyyyy
yyyyyyyyyyyyyyyy
yyy.yyy.yyy.yyy.
yyy.yyy.yyy.yyy.
yyy.yyy.yyy.yyy.
................`],

  [COSA.ARBOL]: [`
.....GGGGGG.....
..GGGGG.GGGGGG..
.GGGGGGG.GGGGGG.
GGGG.GGGGGGG.GGG
GGGGG.GGGGGGG.GG
GGGGGGGG.GGGGGGG
.GGG.GGGG.GGG.G.
..G.G.GGGG.G.G..
...r..rrrr..r...
....rrrr.rrr....
......rr.r......
......r.rr......
......r.rr......
......rrrr......
....rrr.rrrr....
..rrr.rrr.rrrr..`],

  [COSA.CACTUS]: [`
......GGGG......
.....GG.GGG.....
.....GG.GGG..GG.
.....GG.GGG.GG.G
.GG..GG.GGG.GG.G
GG.G.GG.GGG.GG.G
GG.G.GG.GGGGGG.G
GG.G.GG.GGGGG.G.
GG.GGGG.GGG.GG..
GGG.GGG.GGG.....
.GGGGGG.GGG.....
.....GG.GGG.....
.....GG.GGG.....
.....GG.GGG.....
....GGG.GGGG....
..GGGGGGGGGGGG..`],

  [COSA.ROCA]: [`
................
......wwwww.....
...wwwwwwwwww...
..wwwwwwwwwwww..
.wwwwww.wwwwwww.
.wwwwwwww.wwwww.
wwwwwwwwwwwwww.w
wwwwwwwwwwwwwwww
wwwwwwwwwwww.w.w
www.wwwwwwwww.ww
wwwwwwwwwwww.w.w
wwwww.wwwww.w.w.
.wwwwwwwww.w.w..
.wwwwwwww.w.w.w.
..wwww.w.w.w.w..
................`],

  [COSA.CAJA]: [`
yyyyyyyyyyyyyyyy
y.yyyyyyyyyyyy.y
yy............yy
yy.yyy....yyy.yy
yy.yyyy..yyyy.yy
yy..yyyyyyyy..yy
yy...yyyyyy...yy
yy....yyyy....yy
yy....yyyy....yy
yy...yyyyyy...yy
yy..yyyyyyyy..yy
yy.yyyy..yyyy.yy
yy.yyy....yyy.yy
yy............yy
y.yyyyyyyyyyyy.y
yyyyyyyyyyyyyyyy`],

  [COSA.BARRIL]: [`
....RRRRRRRR....
..RRRRRRRRRRRR..
..R..........R..
..RRRRRRRRRRRR..
.RRR.RRRRRR.RRR.
.RRR.RRRRRR.RRR.
................
RRR.RRRRRRRR.RRR
RRR.RRRRRRRR.RRR
RRR.RRRRRRRR.RRR
................
.RRR.RRRRRR.RRR.
.RRR.RRRRRR.RRR.
..RR.RRRRRR.RR..
..RRRRRRRRRRRR..
....RRRRRRRR....`],

  [COSA.BOLA]: [`
.....MMMCCC.....
...MMMMMCCCCC...
..MMMM.MCCCCCC..
.MMMM.MM.CCCCCC.
.MMM.MMM..CCCCC.
MMMMMMMM...CCCCC
MMMMMMM.....CCCC
MMMMM........CCC
CCC........MMMMM
CCCC.....MMMMMMM
CCCCC...MMMMMMMM
.CCCCC..MMMMMMM.
.CCCCCC.MMMMMMM.
..CCCCCCMMMMMM..
...CCCCCMMMMM...
.....CCCMMM.....`],

  [COSA.AGUA]: [`
BBBBBBBBBBBBBBBB
BBCCCBBBBBBBBBBB
BCBBBCBBBBCCCBBB
CBBBBBCBBCBBBCBB
BBBBBBBCCBBBBBCC
BBBBBBBBBBBBBBBB
BBBBBBBBBBBBBBBB
BBBBBBCCCBBBBBBB
BBBBBCBBBCBBBBCC
CBBBCBBBBBCBBCBB
BCCCBBBBBBBCCBBB
BBBBBBBBBBBBBBBB
BBBBBBBBBBBBBBBB
BBCCCBBBBBCCBBBB
BCBBBCBBBCBBCBBB
CBBBBBCCCBBBBCCC`, `
BBBBBBBBBBBBBBBB
BBBBCCCBBBBBBBBB
BBBCBBBCBBBBCCCB
CBCBBBBBCBBCBBBC
BCBBBBBBBCCBBBBB
BBBBBBBBBBBBBBBB
BBBBBBBBBBBBBBBB
BBBBBBBBCCCBBBBB
CCBBBBBCBBBCBBBB
BBCBBBCBBBBBCBBC
BBBCCCBBBBBBBCCB
BBBBBBBBBBBBBBBB
BBBBBBBBBBBBBBBB
BBBBCCCBBBBBCCBB
BBBCBBBCBBBCBBCB
CCCBBBBBCCCBBBBC`, `
BBBBBBBBBBBBBBBB
BBBBBBCCCBBBBBBB
CBBBBCBBBCBBBBCC
BCBBCBBBBBCBBCBB
BBCCBBBBBBBCCBBB
BBBBBBBBBBBBBBBB
BBBBBBBBBBBBBBBB
BBBBBBBBBBCCCBBB
BBCCBBBBBCBBBCBB
BCBBCBBBCBBBBBCB
CBBBBCCCBBBBBBBC
BBBBBBBBBBBBBBBB
BBBBBBBBBBBBBBBB
CBBBBBCCCBBBBBCC
BCBBBCBBBCBBBCBB
BBCCCBBBBBCCCBBB`],

  [COSA.HOYO]: [`
................
................
....yyy.yyyy....
..yyyyyyyyyyyy..
.yyynynnnnynyyy.
yyynnnynnynnnyy.
yynnnnnnnnnnnnyy
yynnnnnnnnnnnnyy
yynnnnnnnnnnnnyy
yyynnnnnnnnnnyyy
.yyyynnnnnnyyyy.
.yy.yyyyyyyy.yy.
..yyyy.yyyyyyy..
....yyyyy.yy....
................
................`],

  [COSA.LAVA]: [`
RRRRRRRRRRRRRRRR
RRRYYRRRRRRRRRRR
RRYRRYRRRRRRYYRR
RRYRRYRRRRRYRRYR
RRRYYRRRRRRRYYRR
RRRRRRRRRRRRRRRR
YYRRRRRRYYYRRRRR
RRYRRRRYRRRYRRRY
RRRYYYYRRRRRYYYR
RRRRRRRRRRRRRRRR
RRRRRRRRRRRRRRRR
RYYRRRRRRRYYRRRR
YRRYRRRRRYRRYRRR
YRRYRRYRRYRRYRRR
RYYRRRRRRRYYRRRR
RRRRRRRRRRRRRRRR`, `
RRRRRRRRRRRRRRRR
RRRRRRRRRRRRRRRR
RRRYYRRRRRRRRRRR
RRYRRYRRRRRRYYRR
RRRYYRRRRRRRYYRR
RRRRRRRRRRRRRRRR
RRYYRRRRRRYYYRRR
YYRRYRRRRYRRRYRR
RRRRRYYYYRRRRRYY
RRRRRRRRRRRRRRRR
RRRRRRRRRRRRRRRR
RRRRRRRRRRYYRRRR
RYYRRRRRRYRRYRRR
RYYRRRRRRYRRYRRR
RRRRRRRRRRYYRRRR
RRRRRRRRRRRRRRRR`],

  [COSA.FUEGO]: [`
.......R........
......RR........
......RRR....R..
..R..RRRR...RR..
..RR.RRRRR.RRR..
..RRRRRRRRRRRR..
.RRRRR.RRRRRRR..
.RRRR...RR.RRRR.
.YYYY....Y..YYY.
.YYY..Y.....YYY.
YYYY.YY..Y..YYYY
YYY..YYY.YY..YYY
YYY.YYYYYYY..YYY
.YYYYYYYYYYYYYY.
..YYYYYYYYYYYY..
....YYYYYYYY....`, `
........R.......
.........R......
...R....RR......
...RR..RRRR.....
..RRR.RRRRR.RR..
..RRRRRRRRRRRR..
..RRRRRRR.RRRRR.
.RRRR.RR...RRRR.
.YYY..Y....YYYY.
.YYY.....Y..YYY.
YYYY..Y..YY.YYYY
YYY..YY.YYY..YYY
YYY..YYYYYYY.YYY
.YYYYYYYYYYYYYY.
..YYYYYYYYYYYY..
....YYYYYYYY....`],

  [COSA.PINCHO]: [`
................
..C....C....C...
..C....C....C...
..CC...CC...CC..
..CC...CC...CC..
.CCC..CCC..CCC..
.CC.C.CC.C.CC.C.
.CC.C.CC.C.CC.C.
.CC.C.CC.C.CC.C.
CCC.CCCC.CCCC.C.
CC.CCCC.CCCC.CC.
CC.CCCC.CCCC.CC.
................
CCCCCCCCCCCCCCCC
C.C.C.C.C.C.C.CC
CCCCCCCCCCCCCCCC`],

  [COSA.ARANA]: [`
.M...M....M...M.
M...M......M...M
M..M........M..M
.M..M.MMMM.M..M.
..M..MMMMMM..M..
...MMMMMMMMMM...
...MM..MM..MM...
.MMMM..MM..MMMM.
M..MMMMMMMMMM..M
...MMMMMMMMMM...
.MMMMM.MM.MMMMM.
M...MMM..MMM...M
...M.MMMMMM.M...
..M...MMMM...M..
.M...M....M...M.
.M..M......M..M.`, `
................
.M..M......M..M.
M..M........M..M
M...M.MMMM.M...M
.MM..MMMMMM..MM.
...MMMMMMMMMM...
...MM..MM..MM...
MMMMM..MM..MMMMM
...MMMMMMMMMM...
.MMMMMMMMMMMMMM.
M..MMM.MM.MMM..M
...MMMM..MMMM...
.MM..MMMMMM..MM.
M...M.MMMM.M...M
M..M........M..M
................`],

  [COSA.SETA]: [`
................
.....RRRRRR.....
...RRR..RRRRR...
..RRRR..RRR..R..
.R..RRRRRRR..RR.
.R..RRR..RRRRRR.
RRRRRRR..RRRR..R
RRR.RRRRRRRRR..R
WWW.WWWWWWWW.WWW
....WWWWWWWW....
....W.WWWW.W....
....W.WWWW.W....
....WWWWWWWW....
....WW....WW....
....WWWWWWWW....
.....WWWWWW.....`],

  [COSA.BANDERA]: [`
.WW.............
.WW.WWW...WWW...
.WWWWWW...WWWWW.
.WWWWWW...WWWWW.
.WW....WWW...WW.
.WW....WWW...WW.
.WW....WWW...WW.
.WW.WWW...WWWWW.
.WW.WWW...WWWWW.
.WW.WWW...WWW...
.WW....WWW......
.WW.............
.WW.............
.WW.............
.WW.............
WWWW............`, `
.WW.............
.WW....WWW......
.WW.WWWWWWWWW...
.WWWWWW...WWWWW.
.WWWWWW...WWWWW.
.WW....WWW...WW.
.WW....WWW...WW.
.WW.WWWWWWWWWWW.
.WW.WWW...WWWWW.
.WW.WWW...WWWWW.
.WW.......WWW...
.WW.............
.WW.............
.WW.............
.WW.............
WWWW............`],

  [COSA.COPA]: [`
..YYYYYYYYYYYY..
..Y.YYYYYYYYYY..
YYY.YYYYYYYYYYYY
Y.Y.YYYYYYYYYY.Y
Y.Y.YYYYYYYYYY.Y
Y.YY.YYYYYYYYY.Y
YY.Y.YYYYYYYY.YY
.YYYY.YYYYYYYYY.
....YY.YYYYY....
.....YYYYYY.....
......YYYY......
.......YY.......
.......YY.......
......YYYY......
....YYYYYYYY....
...YYYYYYYYYY...`],

  [COSA.GEMA]: [`
................
...CCCCCCCCCC...
..CC.C....C.CC..
.CC.CC....CC.CC.
CC.CC......CC.CC
C..C........C..C
CCCCCCCCCCCCCCCC
.C..C......C..C.
.CC.C......C.CC.
..C..C....C..C..
..CC.C....C.CC..
...C..C..C..C...
....C.C..C.C....
.....C.CC.C.....
......CCCC......
.......CC.......`],

  [COSA.TARTA]: [`
........MM......
.......M........
......MMM.......
....MMMMMMMM....
..MMMMMMMMMMMM..
.MMMMMMMMMMMMMM.
.MMMMMMMMMMMMMM.
.MM.MMM.MMM.MMM.
.YY.YYY.YYY.YYY.
.YYYYYYYYYYYYYY.
................
.YYYYYYYYYYYYYY.
.YYYYYYYYYYYYYY.
.YYYYYYYYYYYYYY.
..YYYYYYYYYYYY..
YYYYYYYYYYYYYYYY`],

  [COSA.LUNA]: [`
......YYYYY.....
....YYYYY.......
...YYYYY........
..YYY.Y.........
.YYYYYY.........
.YYYYY..........
YYYYYY..........
YY.YYY..........
YYYYYY..........
YYYYYYY........Y
.YYYYYYY......YY
.YYY.YYYYYYYYYY.
..YYYYYYYYYYYYY.
...YYYYYY.YYYY..
....YYYYYYYYY...
......YYYYY.....`],

  [COSA.LLAVE]: [`
................
................
..YYYY..........
.YYYYYY.........
YYY..YYY........
YY....YY........
YY....YYYYYYYYYY
YY....YYYYYYYYYY
YYY..YYY...YY.YY
.YYYYYY....YY.YY
..YYYY.....YY..Y
................
................
................
................
................`],

  [COSA.PUERTA]: [`
....yyyyyyyy....
..yyy......yyy..
.yy..y.yy.y..yy.
.y.yyy.yy.yyy.y.
yy.yyy.yy.yyy.yy
yy.yyy.yy.yyy.yy
yy.yyy.yy.yyy.yy
yy.yyy.yy.yyy.yy
yy.yyy.yy..yy.yy
yy.yyy.yy..yy.yy
yy.yyy.yy.yyy.yy
yy.yyy.yy.yyy.yy
yy.yyy.yy.yyy.yy
yy.yyy.yy.yyy.yy
yy.yyy.yy.yyy.yy
yyyyyyyyyyyyyyyy`],

  [COSA.FLOR]: [`
......MMMM......
.....MM..MM.....
.MMM.M.MM.M.MMM.
MM.MMMM..MMMM.MM
M...MM.MM.MM...M
MM.MMM.MM.MMM.MM
.MMMMMM..MMMMMM.
...MM.MMMM.MM...
.......GG.......
..GG...GG.......
.GGGG..GG..GG...
.GGGGG.GG.GGGG..
..GGGGGGGGGGGG..
....GGGGGGGG....
.......GG.......
.......GG.......`],

  [COSA.HIELO]: [`
CCCCCCCCCCCCCCC.
C.............CC
C.CC....C......C
C.C....C.......C
C.....C....C...C
C....C....C....C
C...C....C.....C
C.......C......C
C......C.......C
C.....C......C.C
C....C......C..C
C..........C...C
C.........C..C.C
C...........CC.C
CC.............C
.CCCCCCCCCCCCCCC`],
};

/** Caras que se ponen en un momento dado: al pestañear, al ganar, al pensar... */
export type Gesto = 'parpadea' | 'contento' | 'derecha' | 'arriba' | 'duerme' | 'susto';

/** El mismo dibujo, cambiando algunas filas. */
const con = (dibujo: string, filas: Record<number, string>): string =>
  dibujo.trim().split('\n').map((f, i) => filas[i] ?? f).join('\n');

const quieto = (cosa: number): string => DIBUJOS[cosa]![0]!;

export const GESTOS: Record<number, Partial<Record<Gesto, string>>> = {
  [COSA.BOBO]: {
    parpadea: DIBUJOS[COSA.BOBO]![2]!,
    contento: con(quieto(COSA.BOBO), {
      5: '.**************.',
      6: '.***....***..**.',
      7: '.**..**..*.**.*.',
      8: '.**.****.*.**.*.',
      9: '.**************.',
      10: '.**************.',
      11: '.**..........**.',
      12: '..**........**..',
      13: '...***....***...',
      14: '...***....***...',
      15: '..****....****..',
    }),
    derecha: con(quieto(COSA.BOBO), { 8: '.*...**.**..*.*.', 9: '.*...**.**....*.' }),
    arriba: con(quieto(COSA.BOBO), { 7: '.*..**..**.*..*.', 8: '.*..**..**....*.', 9: '.*......**....*.' }),
    duerme: con(DIBUJOS[COSA.BOBO]![2]!, {
      11: '.**************.',
      12: '..*****..*****..',
      13: '...****..****...',
    }),
    susto: con(quieto(COSA.BOBO), {
      7: '.*......**....*.',
      8: '.*...*..**.*..*.',
      9: '.*......**....*.',
      11: '.*****....*****.',
      12: '..***......***..',
      13: '...***....***...',
    }),
  },
  [COSA.PATO]: {
    parpadea: con(quieto(COSA.PATO), { 3: '.......WWWWWW...', 4: '.......WW..WWWWW' }),
    contento: con(quieto(COSA.PATO), {
      3: '.......WW..W....',
      4: '.......WWWWWWWWW',
      5: '.......WWWW.....',
      6: '........WWWWWWWW',
      8: '.WW..WWWWWWWW...',
      9: '.WWWWW.WWWWWWW..',
      10: '.WWW.WWW...WWW..',
    }),
  },
  [COSA.RANA]: {
    parpadea: con(quieto(COSA.RANA), { 3: '.GGGGG....GGGGG.', 4: '.G...GGGGGG...G.', 5: '.GGGGGGGGGGGGGG.' }),
    contento: con(quieto(COSA.RANA), {
      3: '.GGGGG....GGGGG.',
      4: '.G...GGGGGG...G.',
      5: '.GGG.GGGGGG.GGG.',
      7: '.G............G.',
      8: '.GG..........GG.',
      9: '..GGG......GGG..',
    }),
  },
  [COSA.ROBOT]: {
    parpadea: con(quieto(COSA.ROBOT), { 4: '..C..........C..', 5: 'C.C.CCC..CCC.C.C', 6: 'C.C..........C.C' }),
    contento: con(quieto(COSA.ROBOT), {
      4: '..C..C....C..C..',
      5: 'C.C.C.C..C.C.C.C',
      6: 'C.C..........C.C',
      8: '..C.C......C.C..',
      9: '..C..CCCCCC..C..',
    }),
  },
  [COSA.ARANA]: {
    parpadea: con(quieto(COSA.ARANA), { 6: '...MMMMMMMMMM...', 7: '.MMMM..MM..MMMM.' }),
    contento: con(quieto(COSA.ARANA), { 6: '...MM..MM..MM...', 7: '.MMM.MM..MM.MMM.', 10: '.MMM.MMMMMM.MMM.', 11: 'M..MM......MM..M' }),
  },
  [COSA.SETA]: {
    parpadea: con(quieto(COSA.SETA), { 10: '....WWWWWWWW....', 11: '....W..WW..W....' }),
    contento: con(quieto(COSA.SETA), { 10: '....W..WW..W....', 11: '....WWWWWWWW....', 12: '....WW....WW....', 13: '....WWW..WWW....' }),
  },
};

/** Dibujos pequeños para botones y menús. */
export const ICONOS = {
  arriba: `
.......WW.......
......WWWW......
.....WWWWWW.....
....WWWWWWWW....
...WWWWWWWWWW...
..WWWWWWWWWWWW..
.WWWWWWWWWWWWWW.
......WWWW......
......WWWW......
......WWWW......
......WWWW......
......WWWW......
......WWWW......
......WWWW......
................
................`,
  deshacer: `
................
.....W..........
....WW..........
...WWWWWWWW.....
..WWWWWWWWWWW...
.WWWWWWWWWWWWW..
..WWW......WWWW.
...WW.......WWW.
....WW......WWW.
.....W......WWW.
............WWW.
...........WWWW.
.....WWWWWWWWW..
.....WWWWWWWW...
.....WWWWWW.....
................`,
  reiniciar: `
................
.....WWWWW...W..
...WWWWWWWWWWW..
..WWWW....WWWW..
.WWW.....WWWWW..
.WWW............
WWW.............
WWW.............
WWW..........WWW
WWW..........WWW
.WWW........WWW.
.WWW........WWW.
..WWWW....WWWW..
...WWWWWWWWWW...
.....WWWWWW.....
................`,
  pista: `
.....YYYYYY.....
...YYYYYYYYYY...
..YYY.YYYYYYYY..
..YY.YYYYYYYYY..
.YY.YYYYYYYYYYY.
.YY.YYYYYYYYYYY.
.YYYYYYYYYYYYYY.
.YYYYYYYYYYYYYY.
..YYYYYYYYYYYY..
...YYYYYYYYYY...
....YYYYYYYY....
.....YY..YY.....
.....YYYYYY.....
................
.....YYYYYY.....
......YYYY......`,
  menu: `
................
.WWWWWWWWWWWWWW.
.WWWWWWWWWWWWWW.
.WWWWWWWWWWWWWW.
................
................
.WWWWWWWWWWWWWW.
.WWWWWWWWWWWWWW.
.WWWWWWWWWWWWWW.
................
................
.WWWWWWWWWWWWWW.
.WWWWWWWWWWWWWW.
.WWWWWWWWWWWWWW.
................
................`,
  sonido: `
................
.......W........
......WW....W...
.....WWW.....W..
....WWWW..W...W.
WWWWWWWW...W..W.
WWWWWWWW...W..W.
WWWWWWWW...W..W.
WWWWWWWW...W..W.
WWWWWWWW...W..W.
WWWWWWWW...W..W.
....WWWW..W...W.
.....WWW.....W..
......WW....W...
.......W........
................`,
  silencio: `
................
.......W........
......WW........
.....WWW........
....WWWW.R....R.
WWWWWWWW.RR..RR.
WWWWWWWW..RRRR..
WWWWWWWW...RR...
WWWWWWWW...RR...
WWWWWWWW..RRRR..
WWWWWWWW.RR..RR.
....WWWW.R....R.
.....WWW........
......WW........
.......W........
................`,
  vibra: `
................
.....WWWWWW.....
.....W....W.....
..W..W....W..W..
.W.W.W....W.W.W.
W..W.W....W.W..W
W.W..W....W..W.W
W.W..W....W..W.W
W.W..W....W..W.W
W..W.W....W.W..W
.W.W.W....W.W.W.
..W..W.WW.W..W..
.....W....W.....
.....WWWWWW.....
................
................`,
  estrella: `
.......YY.......
.......YY.......
......YYYY......
......YYYY......
.....YYYYYY.....
YYYYYYYYYYYYYYYY
.YYYYYYYYYYYYYY.
..YYYYYYYYYYYY..
...YYYYYYYYYY...
....YYYYYYYY....
...YYYYYYYYYY...
...YYYYYYYYYY...
..YYYYYYYYYYYY..
..YYYYY..YYYYY..
.YYYY......YYYY.
.YY..........YY.`,
  lapiz: `
...........WWW..
..........WWWWW.
.........W.WWWW.
........WWW.WWW.
.......WWWWW.W..
......WWWWWWW...
.....WWWWWWW....
....WWWWWWW.....
...WWWWWWW......
..WWWWWWW.......
..W.WWWW........
.WW..WW.........
.W..WW..........
.WWWW...........
WWW.............
WW..............`,
} as const;
