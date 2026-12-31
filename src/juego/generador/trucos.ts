// Los trucos: tableros mínimos hechos a mano, cada uno con una sola idea poco evidente. La forja los usa
// como semilla y de ahí salen niveles que los mezclan, los esconden y los enredan.
//
// Se escriben como los de la escuela: en minúsculas las cosas, en mayúsculas las palabras.

export interface Truco {
  id: string;
  /** Una idea que el estudio tiene que encontrar imprescindible (lo comprueba una prueba). */
  idea: string;
  dibujo: string;
}

export const TRUCOS: readonly Truco[] = [
  { id: 'sé el muro', idea: 'muro=TÚ', dibujo: `
    .    .    .    .  .       .       .
    .    MURO .    .  muro    muro    muro
    .    .    .    .  muro    bandera muro
    .    BOBO ES   TÚ muro    muro    muro
    .    bobo .    .  .       .       .
    MURO ES   DURO .  BANDERA ES      META` },
  { id: 'palabra puente', idea: 'hundir palabra', dibujo: `
    BOBO ES   TÚ    . agua .       .
    .    .    .     . agua bandera .
    .    bobo .     . agua .       .
    .    .    FLOR  . agua .       BANDERA
    .    .    .     . agua .       ES
    AGUA ES   HUNDE . agua .       META` },
  { id: 'ábrete tú', idea: 'bobo=ABRE', dibujo: `
    BOBO   ES    TÚ     muro   bandera
    .      .     .      muro   .
    .      BOBO  .      puerta .
    .      .     .      muro   muro
    .      LLAVE ES     ABRE   .
    .      bobo  .      muro   BANDERA
    PUERTA ES    CIERRA muro   ES
    MURO   ES    DURO   llave  META` },
  { id: 'sé la llave', idea: 'llave=TÚ', dibujo: `
    MURO  LLAVE ES ABRE muro   bandera BANDERA
    ES    .     .  .    muro   .       ES
    DURO  LLAVE .  .    puerta .       META
    .     .     .  .    muro   .       .
    .     BOBO  ES TÚ   muro   muro    muro
    .     bobo  .  .    .      .       .
    llave .     .  .    PUERTA ES      CIERRA` },
  { id: 'rocas de aire', idea: 'roca≠EMPUJA', dibujo: `
    BOBO ES   TÚ     muro    muro muro
    .    .    .      roca    roca bandera
    .    .    .      muro    muro muro
    ROCA ES   EMPUJA .       .    .
    .    bobo .      .       .    .
    MURO ES   DURO   BANDERA ES   META` },
  { id: 'aparta el agua', idea: 'agua=EMPUJA', dibujo: `
    BOBO ES   TÚ     agua .       BANDERA
    .    .    .      agua bandera ES
    .    bobo .      agua .       META
    AGUA ES   .      agua .       .
    .    .    EMPUJA agua .       .
    AGUA ES   DURO   agua .       .` },
  { id: 'aparta el fuego', idea: 'malo=EMPUJA', dibujo: `
    BOBO    ES   TÚ     fuego .
    .       bobo .      fuego bandera
    FUEGO   .    .      fuego .
    muro    ES   EMPUJA muro  muro
    FUEGO   ES   MALO   .     .
    BANDERA ES   META   .     .` },
  { id: 'la meta es el muro', idea: 'muro=META', dibujo: `
    BOBO ES   TÚ muro muro
    .    .    .  muro .
    .    MURO ES .    .
    .    bobo .  META .` },
  { id: 'el fuego premiado', idea: 'malo=META', dibujo: `
    BOBO ES    TÚ .    fuego
    .    .     .  .    .
    .    FUEGO .  .    .
    .    bobo  ES META .` },
  { id: 'el muro florece', idea: 'muro>flor', dibujo: `
    BOBO ES   TÚ   muro muro
    .    .    .    muro muro
    .    MURO ES   .    .
    .    bobo .    FLOR FLOR
    .    .    .    .    ES
    MURO ES   DURO .    META` },
  { id: 'bobo se transforma', idea: 'bobo>muro', dibujo: `
    LLAVE ES   TÚ .    .    .
    .     .    .  .    bobo .
    .     .    .  .    .    .
    .     BOBO .  .    .    META
    llave ES   .  MURO ES   .` },
  { id: 'cualquiera es llave', idea: 'roca=ABRE', dibujo: `
    BOBO    ES   TÚ     muro   bandera
    .       .    .      muro   .
    ROCA    ES   roca   puerta .
    .       bobo ABRE   muro   muro
    .       roca .      .      MURO
    PUERTA  ES   CIERRA .      ES
    BANDERA ES   META   .      DURO` },
  { id: 'los muros también se abren', idea: 'muro=CIERRA', dibujo: `
    BOBO    ES     TÚ   bandera muro
    .       .      .    muro    muro
    MURO    .      .    llave   muro
    ES      bobo   .    .       muro
    .       CIERRA .    muro    MURO
    muro    LLAVE  ES   ABRE    ES
    BANDERA ES     META .       DURO` },
  { id: 'la palabra prestada', idea: 'premio≠META', dibujo: `
    BOBO    ES   TÚ   muro bandera
    BOBO    .    .    muro muro
    BANDERA ES   META .    .
    .       bobo .    .    .
    MURO    ES   DURO .    .` },
  { id: 'el agua es roca', idea: 'agua>roca', dibujo: `
    BOBO    ES   TÚ   agua .
    .       bobo .    agua bandera
    AGUA    .    .    agua .
    muro    ES   ROCA muro muro
    AGUA    ES   MALO .    .
    BANDERA ES   META .    .` },
  { id: 'dos a la vez', idea: 'ser varios', dibujo: `
    BOBO ES   TÚ   .  muro    pato    muro
    .    .    .    .  muro    bandera muro
    .    PATO ES   .  muro    muro    muro
    .    .    bobo TÚ .       .       .
    MURO ES   DURO .  BANDERA ES      META` },
  { id: 'empuja a bobo', idea: 'bobo=EMPUJA', dibujo: `
    PATO ES   TÚ     muro muro    muro    MURO
    muro .    .      muro .       bandera ES
    muro pato EMPUJA bobo .       .       DURO
    BOBO ES   .      muro muro    muro    muro
    BOBO ES   DURO   .    BANDERA ES      META` },
];
