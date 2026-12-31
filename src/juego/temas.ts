// Decorados: qué cosas aparecen juntas en un nivel y de qué color es el borde de la pantalla.

import { COSA } from './palabras.ts';

export interface Tema {
  id: string;
  /** Color del BORDER, de 0 a 7 como en el Spectrum. */
  borde: number;
  muros: number[];
  empujables: number[];
  hondos: number[];
  malos: number[];
  metas: number[];
  otros: number[];
}

const C = COSA;

export const TEMAS: readonly Tema[] = [
  { id: 'castillo', borde: 1, muros: [C.MURO, C.VALLA], empujables: [C.ROCA, C.BARRIL], hondos: [C.AGUA, C.HOYO], malos: [C.PINCHO, C.FUEGO], metas: [C.BANDERA, C.COPA, C.GEMA], otros: [C.ROBOT, C.RANA] },
  { id: 'bosque', borde: 4, muros: [C.ARBOL, C.SETO], empujables: [C.ROCA, C.CAJA], hondos: [C.AGUA, C.HOYO], malos: [C.ARANA, C.SETA], metas: [C.TARTA, C.BANDERA, C.LUNA], otros: [C.RANA, C.PATO] },
  { id: 'granja', borde: 6, muros: [C.VALLA, C.SETO], empujables: [C.CAJA, C.BARRIL], hondos: [C.AGUA, C.HOYO], malos: [C.SETA, C.PINCHO], metas: [C.COPA, C.TARTA, C.BANDERA], otros: [C.PATO, C.RANA] },
  { id: 'desierto', borde: 2, muros: [C.CACTUS, C.MURO], empujables: [C.ROCA, C.BARRIL], hondos: [C.HOYO, C.AGUA], malos: [C.FUEGO, C.ARANA], metas: [C.GEMA, C.COPA, C.BANDERA], otros: [C.ROBOT, C.RANA] },
  { id: 'volcan', borde: 2, muros: [C.MURO, C.VALLA], empujables: [C.ROCA, C.BOLA], hondos: [C.LAVA, C.HOYO], malos: [C.FUEGO, C.PINCHO], metas: [C.GEMA, C.BANDERA, C.LUNA], otros: [C.ROBOT, C.RANA] },
  { id: 'nieve', borde: 5, muros: [C.HIELO, C.ARBOL], empujables: [C.BOLA, C.CAJA], hondos: [C.AGUA, C.HOYO], malos: [C.PINCHO, C.ARANA], metas: [C.BANDERA, C.LUNA, C.TARTA], otros: [C.PATO, C.ROBOT] },
  { id: 'espacio', borde: 0, muros: [C.MURO, C.HIELO], empujables: [C.BARRIL, C.BOLA], hondos: [C.HOYO, C.LAVA], malos: [C.FUEGO, C.PINCHO], metas: [C.LUNA, C.GEMA, C.COPA], otros: [C.ROBOT, C.PATO] },
];

export const temaDe = (id: string): Tema => TEMAS.find((t) => t.id === id) ?? TEMAS[0]!;
