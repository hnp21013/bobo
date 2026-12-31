// Vocabulario del juego: las COSAS que hay en el tablero y las PALABRAS que se empujan.
//
// Todo objeto del tablero tiene un "tipo", un número de 0 a 95:
//    0..31  cosas (BOBO, MURO, ROCA...)
//   32..63  la palabra que nombra a cada cosa (32 + cosa)
//   64..79  propiedades (TÚ, META, DURO...)
//   80, 81  las palabras de enlace: ES, Y

export const COSA = {
  BOBO: 0, PATO: 1, RANA: 2, ROBOT: 3,
  MURO: 4, SETO: 5, VALLA: 6, ARBOL: 7, CACTUS: 8,
  ROCA: 9, CAJA: 10, BARRIL: 11, BOLA: 12,
  AGUA: 13, HOYO: 14, LAVA: 15,
  FUEGO: 16, PINCHO: 17, ARANA: 18, SETA: 19,
  BANDERA: 20, COPA: 21, GEMA: 22, TARTA: 23, LUNA: 24,
  LLAVE: 25, PUERTA: 26, FLOR: 27, HIELO: 28,
} as const;

export interface Cosa {
  /** Tal y como se escribe en la ficha, con sus tildes. */
  nombre: string;
  articulo: 'EL' | 'LA';
  /** Género para concordar: "el agua es dura" lleva EL, pero es femenina. */
  genero: 'm' | 'f';
}

const el = (nombre: string): Cosa => ({ nombre, articulo: 'EL', genero: 'm' });
const la = (nombre: string): Cosa => ({ nombre, articulo: 'LA', genero: 'f' });

export const COSAS: readonly Cosa[] = [
  el('BOBO'), el('PATO'), la('RANA'), el('ROBOT'),
  el('MURO'), el('SETO'), la('VALLA'), el('ÁRBOL'), el('CACTUS'),
  la('ROCA'), la('CAJA'), el('BARRIL'), la('BOLA'),
  { nombre: 'AGUA', articulo: 'EL', genero: 'f' }, el('HOYO'), la('LAVA'),
  el('FUEGO'), el('PINCHO'), la('ARAÑA'), la('SETA'),
  la('BANDERA'), la('COPA'), la('GEMA'), la('TARTA'), la('LUNA'),
  la('LLAVE'), la('PUERTA'), la('FLOR'), el('HIELO'),
];

/** Número de cada propiedad. Su bit es `1 << número`. */
export const PROP = {
  TU: 0, META: 1, DURO: 2, EMPUJA: 3, HUNDE: 4, MALO: 5, ABRE: 6, CIERRA: 7,
} as const;

export interface Propiedad {
  nombre: string;
  /** Forma femenina, si cambia: DURO / DURA. */
  femenino?: string;
  /** Explicación corta para los niños. */
  explica: string;
}

export const PROPIEDADES: readonly Propiedad[] = [
  { nombre: 'TÚ', explica: 'LO QUE MUEVES TÚ.' },
  { nombre: 'META', explica: 'TÓCALA Y GANAS.' },
  { nombre: 'DURO', femenino: 'DURA', explica: 'NO SE PUEDE PASAR.' },
  { nombre: 'EMPUJA', explica: 'SE PUEDE EMPUJAR.' },
  { nombre: 'HUNDE', explica: 'SE TRAGA LO QUE CAE DENTRO, Y DESAPARECEN LOS DOS.' },
  { nombre: 'MALO', femenino: 'MALA', explica: 'SI LO TOCAS, DESAPARECES.' },
  { nombre: 'ABRE', explica: 'SE EMPUJA Y ABRE LO QUE CIERRA. LUEGO SE GASTA.' },
  { nombre: 'CIERRA', explica: 'NO DEJA PASAR HASTA QUE LO ABRES.' },
];

export const NUM_TIPOS = 96;
export const TXT_NOMBRE = 32;
export const TXT_PROP = 64;
export const TXT_ES = 80;
export const TXT_Y = 81;

export const esPalabra = (tipo: number): boolean => tipo >= TXT_NOMBRE;
export const esNombre = (tipo: number): boolean => tipo >= TXT_NOMBRE && tipo < TXT_PROP;
export const esPropiedad = (tipo: number): boolean => tipo >= TXT_PROP && tipo < TXT_ES;

/** La palabra que nombra a una cosa. */
export const palabraDe = (cosa: number): number => TXT_NOMBRE + cosa;
/** La palabra de una propiedad. */
export const palabraProp = (prop: number): number => TXT_PROP + prop;

/** Texto de una ficha, sin concordar. */
export function textoDe(tipo: number): string {
  if (tipo === TXT_ES) return 'ES';
  if (tipo === TXT_Y) return 'Y';
  if (esPropiedad(tipo)) return PROPIEDADES[tipo - TXT_PROP]!.nombre;
  if (esNombre(tipo)) return COSAS[tipo - TXT_NOMBRE]!.nombre;
  return COSAS[tipo]!.nombre;
}

/** La propiedad concordada con su sujeto: la puerta es DURA, el muro es DURO. */
export function propConcordada(prop: number, cosa: number): string {
  const p = PROPIEDADES[prop]!;
  return COSAS[cosa]!.genero === 'f' && p.femenino ? p.femenino : p.nombre;
}

/** Una regla escrita como se dice: "LA PUERTA ES DURA", "BOBO ERES TÚ", "LA ROCA ES BANDERA". */
export function fraseDe(cosa: number, objeto: number): string {
  const c = COSAS[cosa]!;
  const sujeto = cosa === COSA.BOBO ? c.nombre : `${c.articulo} ${c.nombre}`;
  if (esPropiedad(objeto)) {
    const p = objeto - TXT_PROP;
    return `${sujeto} ${p === PROP.TU ? 'ERES' : 'ES'} ${propConcordada(p, cosa)}`;
  }
  return `${sujeto} ES ${textoDe(objeto)}`;
}

const porTexto = new Map<string, number>();
COSAS.forEach((c, i) => {
  porTexto.set(c.nombre.toLowerCase(), i);
  porTexto.set(c.nombre, palabraDe(i));
});
PROPIEDADES.forEach((p, i) => porTexto.set(p.nombre, palabraProp(i)));
porTexto.set('ES', TXT_ES);
porTexto.set('Y', TXT_Y);

/** Tipo a partir de su nombre: en minúsculas la cosa ("muro"), en mayúsculas la palabra ("MURO"). */
export function tipoDe(texto: string): number {
  const t = porTexto.get(texto);
  if (t === undefined) throw new Error(`No conozco "${texto}"`);
  return t;
}
