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
..ggg..ggg..ggg.
.g.gggg.gggg.ggg
gggg.ggggg.ggggg
gg.gggg.ggggg.gg
ggggg.ggggg.gggg
g.gggggg.ggggg.g
ggg.ggggggg.gggg
.gggg.ggg.gggg.g
gg.gggggggg.gggg
ggggg.ggg.ggggg.
g.gggggggggg.ggg
gggg.gggg.gggggg
gg.ggggg.gggg.gg
ggggg.ggggg.gggg
.ggggggg.ggggggg
..ggg.ggg.gggg..`],

  [COSA.VALLA]: [`
..y.......y.....
.yyy.....yyy....
yyyyy...yyyyy...
yyyyy...yyyyy...
yyyyyyyyyyyyyyyy
yyyyyyyyyyyyyyyy
yyyyy...yyyyy...
yyyyy...yyyyy...
yyyyy...yyyyy...
yyyyyyyyyyyyyyyy
yyyyyyyyyyyyyyyy
yyyyy...yyyyy...
yyyyy...yyyyy...
yyyyy...yyyyy...
yyyyy...yyyyy...
................`],

  [COSA.ARBOL]: [`
.....GGGGG......
..GGGGG.GGGGG...
.GGG.GGGGGGGGG..
GGGGGGGGG.GGGGG.
GG.GGGGGGGGGG.GG
GGGGGG.GGGGGGGGG
.GGGGGGGGG.GGGG.
..GGG.GGGGGGGG..
.....rrrrrr.....
......rrrr......
......rr.r......
......rrrr......
......r.rr......
......rrrr......
.....rrrrrr.....
...rrrr..rrrr...`],

  [COSA.CACTUS]: [`
......GGGG......
.....GG.GGG.....
.....GGGG.G.....
.GG..GG.GGG.....
GG.G.GGGG.G..GG.
GGGG.GG.GGG.GG.G
GG.G.GGGG.G.GGGG
GGGG.GG.GGG.GG.G
.GGGGGGGG.G.GGGG
..GGGGG.GGGGG.G.
.....GGGG.GGGGG.
.....GG.GGG.....
.....GGGG.G.....
.....GG.GGG.....
.....GGGG.G.....
...GGGGGGGGGG...`],

  [COSA.ROCA]: [`
................
.....wwwwww.....
...wwwwwwwwww...
..wwwwwwww.www..
.wwwwwwwwww.www.
.www.wwwwwwwwww.
wwwwwwwwwwwww.ww
wwwwwwwwwwwwwwww
wwwwww.wwwwwww.w
wwwwwww.wwwww.ww
w.wwwwwwwwwwwwww
wwwwwwwwww.w.w.w
.ww.wwwwwww.w.w.
.wwwwww.w.w.w.w.
..w.w.w.w.w.w...
................`],

  [COSA.CAJA]: [`
yyyyyyyyyyyyyyyy
y..............y
y.yyyyyyyyyyyy.y
y.yy........yy.y
y.yyy......yyy.y
y.y.yyy..yyy.y.y
y.y..yyyyyy..y.y
y.y....yy....y.y
y.y...yyyy...y.y
y.y..yyyyyy..y.y
y.y.yyy..yyy.y.y
y.yyy......yyy.y
y.yy........yy.y
y.yyyyyyyyyyyy.y
y..............y
yyyyyyyyyyyyyyyy`],

  [COSA.BARRIL]: [`
....RRRRRRRR....
..RRRRRRRRRRRR..
..R..........R..
..RRRRRRRRRRRR..
.RRR.RRRR.RRRRR.
.RRR.RRRR.RRRRR.
................
RRRR.RRRR.RRRRRR
RRRR.RRRR.RRRRRR
RRRR.RRRR.RRRRRR
................
.RRR.RRRR.RRRRR.
.RRR.RRRR.RRRRR.
..RR.RRRR.RRRR..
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
.....yyyyyy.....
..yyyyyyyyyyyy..
.yyyyyyyyyyyyyy.
yyyynynynynyyyyy
yyynynynynynyyyy
yynnnynynnnnnyyy
yynnnnnnnnnnnnyy
yynnnnnnnnnnnnyy
yyynnnnnnnnnnyyy
.yyynnnnnnnnyyy.
.yyyyyyyyyyyyyy.
..yyyyyyyyyyyy..
....yy.yy.yy....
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
..yyyyyyyyyyyy..
.yyy.yyyyyy.yyy.
.yy.y.yyyy.y.yy.
yyy.y.yyyy.y.yyy
yyy.y.yyyy.y.yyy
yyy.y.yyyy.y.yyy
yyy.y.yyyy.y.yyy
yyy.y.yyyy.y.yyy
yyy.y.yy...y.yyy
yyy.y.yy...y.yyy
yyy.y.yyy.yy.yyy
yyy.y.yyy.yy.yyy
yyy.y.yyyy.y.yyy
yyy.y.yyyy.y.yyy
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
