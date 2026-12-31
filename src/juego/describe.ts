// Explica con palabras lo que hay en una casilla cuando se toca con el dedo.

import type { Regla } from './motor.ts';
import {
  COSAS, PROP, PROPIEDADES, TXT_ES, TXT_NOMBRE, TXT_PROP, TXT_Y, esNombre, esPalabra, esPropiedad, fraseDe,
  propConcordada, textoDe,
} from './palabras.ts';

/** Una regla en una frase, con lo que significa. */
function explica(r: Regla): string {
  const frase = fraseDe(r.sujeto, r.objeto);
  if (!esPropiedad(r.objeto)) return `${frase}: ¡SE TRANSFORMA!`;
  const p = r.objeto - TXT_PROP;
  if (p === PROP.TU) return `¡${frase}!`;
  return `${frase}: ${PROPIEDADES[p]!.explica}`;
}

export function describe(tipos: readonly number[], reglas: readonly Regla[]): string | null {
  if (!tipos.length) return null;
  const palabra = tipos.find(esPalabra);
  if (palabra !== undefined) {
    if (palabra === TXT_ES) return 'ES: UNE DOS PALABRAS Y FORMA UNA REGLA.';
    if (palabra === TXT_Y) return 'Y: SIRVE PARA DECIR DOS COSAS A LA VEZ.';
    if (esPropiedad(palabra)) return `${textoDe(palabra)}: ${PROPIEDADES[palabra - TXT_PROP]!.explica}`;
    if (esNombre(palabra)) return `ES LA PALABRA ${COSAS[palabra - TXT_NOMBRE]!.nombre}. ¡SE PUEDE EMPUJAR!`;
  }
  // Si hay varias cosas juntas, interesa la que tiene reglas.
  const deEsta = (t: number) => reglas.filter((r) => r.sujeto === t);
  const cosa = [...tipos].sort((a, b) => deEsta(b).length - deEsta(a).length)[0]!;
  const suyas = [...new Map(deEsta(cosa).map((r) => [r.objeto, r])).values()];
  const c = COSAS[cosa]!;
  if (!suyas.length) return `${c.articulo} ${c.nombre} NO HACE NADA... POR AHORA.`;
  if (suyas.length === 1) return explica(suyas[0]!);
  const partes = suyas.map((r) => (esPropiedad(r.objeto) ? propConcordada(r.objeto - TXT_PROP, cosa) : textoDe(r.objeto)));
  const ultimo = partes.pop()!;
  const eres = suyas.some((r) => r.objeto === TXT_PROP + PROP.TU);
  return `${cosa === 0 ? '' : `${c.articulo} `}${c.nombre} ${eres ? 'ERES' : 'ES'} ${partes.join(', ')} Y ${ultimo}.`;
}
