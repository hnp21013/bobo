// La imagen de cada cosa y de cada palabra del tablero.

import {
  COSA, COSAS, PROP, TXT_ES, TXT_NOMBRE, TXT_PROP, TXT_Y, esNombre, esPalabra, esPropiedad, textoDe,
} from '../juego/palabras.ts';
import { AMARILLO, AZUL, BLANCO, BRILLO, CIAN, COLOR_BOBO, MAGENTA, NADA, NEGRO, ROJO, VERDE } from './colores.ts';
import { DIBUJOS, GESTOS, type Gesto } from './dibujos.ts';
import { FICHA_ESTRECHA, FICHA_FINA, FICHA_GRUESA, type Letra } from './letras.ts';
import { Lienzo, leeDibujo, type Dibujo } from './lienzo.ts';

export const LADO = 16;

/** Fotogramas de cada cosa. */
export const COSA_DIBUJO: readonly (readonly Dibujo[])[] = COSAS.map((c, i) => {
  const d = DIBUJOS[i];
  if (!d) throw new Error(`Falta el dibujo de ${c.nombre}`);
  return d.map(leeDibujo);
});

const GESTO_DIBUJO = new Map(Object.entries(GESTOS).map(([cosa, gestos]) => [
  Number(cosa), Object.fromEntries(Object.entries(gestos).map(([g, d]) => [g, leeDibujo(d)])) as Partial<Record<Gesto, Dibujo>>,
]));

/** La cara que pone esa cosa, si es de las que tienen cara. */
export const gestoDe = (cosa: number, gesto: Gesto): Dibujo | undefined => GESTO_DIBUJO.get(cosa)?.[gesto];

/** Color de cada palabra: el que más se ve en su dibujo, para que se emparejen de un vistazo. */
const COLOR_COSA: readonly number[] = COSA_DIBUJO.map(([d], i) => {
  if (i === COSA.AGUA) return CIAN; // en azul sobre negro no hay quien lo lea
  const veces = new Map<number, number>();
  for (const c of d!.px) if (c !== NADA && c !== NEGRO) veces.set(c, (veces.get(c) ?? 0) + 1);
  const c = [...veces].sort((a, b) => b[1] - a[1])[0]![0];
  return c === COLOR_BOBO ? c : c & 7;
});

const COLOR_PROP: Record<number, number> = {
  [PROP.TU]: MAGENTA, [PROP.META]: VERDE, [PROP.DURO]: BLANCO, [PROP.EMPUJA]: AMARILLO,
  [PROP.HUNDE]: AZUL, [PROP.MALO]: ROJO, [PROP.ABRE]: CIAN, [PROP.CIERRA]: CIAN,
};

/** El color (sin brillo) de una palabra o de lo que nombra. */
export function colorDe(tipo: number, bobo: number): number {
  if (tipo === TXT_ES || tipo === TXT_Y) return BLANCO;
  if (esPropiedad(tipo)) return COLOR_PROP[tipo - TXT_PROP]!;
  const c = COLOR_COSA[esNombre(tipo) ? tipo - TXT_NOMBRE : tipo]!;
  return c === COLOR_BOBO ? bobo & 7 : c;
}

const CABE = LADO - 2;
const largoDe = (letras: Letra[], hueco: number): number => letras.reduce((n, l) => n + l.ancho + hueco, -hueco);

/** Escribe un renglón centrado, con las letras apoyadas en la línea `base`. */
function renglon(o: Lienzo, signos: string[], base: number, color: number, alfabeto: Map<string, Letra>): void {
  const letras = signos.map((c) => alfabeto.get(c)!);
  // Si no cabe, se estrechan letras una a una hasta que entre.
  for (const estrecha of [(c: string) => c, (c: string) => c.toLowerCase()]) {
    for (let i = 0; i < letras.length && largoDe(letras, 1) > CABE; i++) {
      letras[i] = FICHA_ESTRECHA.get(estrecha(signos[i]!)) ?? letras[i]!;
    }
  }
  const hueco = alfabeto === FICHA_GRUESA && largoDe(letras, 2) <= CABE ? 2 : 1;
  let x = Math.floor((LADO - largoDe(letras, hueco)) / 2);
  for (const l of letras) {
    o.letra(l, x, base - l.filas.length + 1, color);
    x += l.ancho + hueco;
  }
}

/**
 * Dibuja una palabra en su ficha, dejando un píxel de margen a cada lado para su caja.
 * Los nombres van con letras de color sobre negro y las propiedades en INVERSE. Encendida (`activa`)
 * si forma parte de una frase que vale; si no, sin BRIGHT.
 */
function pintaPalabra(palabra: string, tipo: number, color: number, activa: boolean): Dibujo {
  const o = new Lienzo(LADO, LADO);
  const brillo = activa ? BRILLO : 0;
  const inversa = esPropiedad(tipo);
  const oscuro = color === AZUL || color === ROJO || color === MAGENTA;
  const tinta = inversa ? (oscuro ? BLANCO + brillo : NEGRO) : color + brillo;
  o.borra(inversa ? color + brillo : NEGRO);

  const letras = [...palabra];
  if (letras.length <= 2) {
    // Una o dos letras: a doble altura, como los títulos de los juegos de Spectrum.
    let x = letras.length === 1 ? 5 : 1;
    for (const c of letras) {
      const conTilde = c === 'Ú';
      o.letra(FICHA_GRUESA.get(conTilde ? 'U' : c)!, x, palabra.includes('Ú') ? 4 : 3, tinta, 1, 2);
      if (conTilde) {
        o.caja(x + 3, 1, 2, 1, tinta);
        o.caja(x + 2, 2, 2, 1, tinta);
      }
      x += 8;
    }
  } else {
    const corte = letras.length === 4 || palabra === 'ÁRBOL' ? 2 : 3;
    const alfabeto = letras.length === 4 ? FICHA_GRUESA : FICHA_FINA;
    renglon(o, letras.slice(0, corte), 6, tinta, alfabeto);
    renglon(o, letras.slice(corte), 13, tinta, alfabeto);
  }
  return { ancho: LADO, alto: LADO, px: o.px };
}

const guardadas = new Map<string, Dibujo>();

/** La ficha de una palabra, dibujada una sola vez. */
export function ficha(texto: string, tipo: number, color: number, activa: boolean): Dibujo {
  const clave = `${texto}|${tipo}|${color}|${activa}`;
  let d = guardadas.get(clave);
  if (!d) {
    d = pintaPalabra(texto, tipo, color, activa);
    guardadas.set(clave, d);
  }
  return d;
}

/** La imagen de cualquier tipo, sea cosa o palabra. */
export const imagenDe = (tipo: number, bobo: number): Dibujo =>
  (esPalabra(tipo) ? ficha(textoDe(tipo), tipo, colorDe(tipo, bobo), true) : COSA_DIBUJO[tipo]![0]!);
