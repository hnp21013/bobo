// Láminas para revisar el arte: todos los dibujos, todas las palabras y el alfabeto.
//   node herramientas/laminas.ts <carpeta>
import { COSAS, PROPIEDADES, TXT_ES, TXT_PROP, TXT_Y, palabraDe } from '../src/juego/palabras.ts';
import { ICONOS } from '../src/pantalla/dibujos.ts';
import { COSA_DIBUJO, colorDe, ficha } from '../src/pantalla/fichas.ts';
import { Lienzo, leeDibujo } from '../src/pantalla/lienzo.ts';
import { NEGRO, NADA } from '../src/pantalla/colores.ts';
import { nivelDeTexto, motorDe } from '../src/juego/nivel.ts';
import { TEMAS } from '../src/juego/temas.ts';
import { pintaTablero, vistaDe } from '../src/pantalla/tablero.ts';
import { guardaPng } from './png.ts';

const carpeta = process.argv[2] ?? '.';
const COL = 10;
const limpia = (l: Lienzo) => l.px.forEach((c, i) => { if (c === NADA) l.px[i] = NEGRO; });
{
  const l = new Lienzo(COL * 20 + 4, Math.ceil(COSAS.length / COL) * 40 + 4 + 24);
  COSAS.forEach((c, i) => {
    const x = (i % COL) * 20 + 4;
    const y = Math.floor(i / COL) * 40 + 4;
    l.dibuja(COSA_DIBUJO[i]![0]!, x, y);
    l.dibuja(ficha(c.nombre, palabraDe(i), colorDe(palabraDe(i), 14), true), x, y + 18);
  });
  const y = Math.ceil(COSAS.length / COL) * 40 + 6;
  PROPIEDADES.forEach((p, i) => l.dibuja(ficha(p.nombre, TXT_PROP + i, colorDe(TXT_PROP + i, 14), true), i * 20 + 4, y));
  l.dibuja(ficha('ES', TXT_ES, 7, true), 8 * 20 + 4, y);
  l.dibuja(ficha('ERES', TXT_ES, 7, true), 9 * 20 + 4, y);
  limpia(l);
  guardaPng(l, `${carpeta}/lamina-cosas.png`, 5);
}
{
  const l = new Lienzo(224, 92);
  ['ABCDEFGHIJKLMNÑOPQRSTUVWXYZ', 'ÁÉÍÓÚÜ 0123456789', '.,:;!¡?¿-+/()\'"%=<>·©', '¡MUY BIEN! ¿OTRO NIVEL?'].forEach((s, i) => l.texto(s, 4, 4 + i * 10, 15));
  l.fina('ABCDEFGHIJKLMNÑOPQRSTUVWXYZÁÉÍÓÚÜ', 4, 46, 14);
  l.fina('0123456789 ¡HOLA, LEÓN! ¿VES? A-B: SÍ.', 4, 80, 13);
  Object.values(ICONOS).forEach((d, i) => l.dibuja(leeDibujo(d), 4 + i * 20, 58));
  l.dibuja(ficha('Y', TXT_Y, 7, true), 200, 58);
  limpia(l);
  guardaPng(l, `${carpeta}/lamina-letras.png`, 5);
}
{
  // Las frases tal y como se ven jugando, encendidas y apagadas.
  const m = motorDe(nivelDeTexto(`
    BANDERA ES META . ÁRBOL ES DURO . ROCA ES EMPUJA
    BOBO ES TÚ . ARAÑA ES MALO . PATO ES TÚ
    LLAVE ES ABRE . PUERTA ES CIERRA . AGUA ES HUNDE
    BANDERA ES . META ÁRBOL . DURO . ROCA . EMPUJA
    BOBO . TÚ . ARAÑA . MALO . PATO CACTUS BARRIL
    VALLA . ABRE . PUERTA . CIERRA . LAVA FUEGO HUNDE`));
  const l = new Lienzo(11 * 16, 6 * 16);
  pintaTablero(l, vistaDe(m), TEMAS[0]!, 0, 0);
  limpia(l);
  guardaPng(l, `${carpeta}/lamina-frases.png`, 7);
}
