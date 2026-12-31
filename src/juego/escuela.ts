// La escuela de Bobo: doce niveles hechos a mano que enseñan una cosa cada uno.

import { nivelDeTexto, type Nivel } from './nivel.ts';

interface Leccion {
  titulo: string;
  tema: string;
  /** Lo que se dice mientras se juega. */
  ayuda: string;
  dibujo: string;
}

const LECCIONES: readonly Leccion[] = [
  {
    titulo: 'HOLA, BOBO', tema: 'bosque',
    ayuda: 'DESLIZA EL DEDO O PULSA LAS FLECHAS. ¡LLEVA A BOBO A LA BANDERA!',
    dibujo: `
      BOBO ES TÚ . .       .  .
      .    .  .  . .       .  .
      .    .  .  . .       .  .
      bobo .  .  . .       .  bandera
      .    .  .  . .       .  .
      .    .  .  . .       .  .
      .    .  .  . BANDERA ES META`,
  },
  {
    titulo: 'EL MURO', tema: 'castillo',
    ayuda: 'EL MURO ES DURO: NO SE PUEDE PASAR. ¡DA LA VUELTA!',
    dibujo: `
      BOBO ES   TÚ . MURO    ES DURO
      .    .    .  muro . . .
      .    .    .  muro . . .
      .    bobo .  muro . bandera .
      .    .    .  muro . . .
      .    .    .  .    . . .
      .    .    .  . BANDERA ES META`,
  },
  {
    titulo: '¡A EMPUJAR!', tema: 'castillo',
    ayuda: 'LA ROCA SE EMPUJA. APÁRTALA DEL CAMINO.',
    dibujo: `
      BOBO ES   TÚ     .    MURO    ES DURO
      .    .    .      muro .       .  .
      .    .    .      muro .       .  .
      .    bobo .      roca .       .  bandera
      .    .    .      muro .       .  .
      .    .    .      muro .       .  .
      ROCA ES   EMPUJA muro BANDERA ES META`,
  },
  {
    titulo: 'FALTA UNA PALABRA', tema: 'granja',
    ayuda: '¡LAS PALABRAS TAMBIÉN SE EMPUJAN! COMPLETA LA FRASE: BANDERA ES META.',
    dibujo: `
      BOBO ES      TÚ .    .    .  .
      .    .       .  .    .    .  .
      .    bandera .  .    .    .  .
      .    .       .  .    .    bobo .
      BANDERA ES   .  META .    .  .
      .    .       .  .    .    .  .
      .    .       .  .    .    .  .`,
  },
  {
    titulo: 'ROMPE LA REGLA', tema: 'castillo',
    ayuda: 'EL MURO ES DURO... ¿Y SI ROMPES LA FRASE? EMPUJA UNA DE SUS PALABRAS.',
    dibujo: `
      BOBO ES   TÚ . .    .       .       .
      .    .    .  . .    muro    muro    muro
      .    MURO ES DURO . muro    bandera muro
      .    .    .  . .    muro    muro    muro
      .    .    .  . .    .       .       .
      .    bobo .  . .    .       .       .
      .    .    .  . .    BANDERA ES      META`,
  },
  {
    titulo: '¡AL AGUA!', tema: 'granja',
    ayuda: 'EL AGUA SE TRAGA LO QUE CAE DENTRO. TIRA LA CAJA AL AGUA Y PASA.',
    dibujo: `
      BOBO ES   TÚ     .    agua .    .       .
      .    .    .      .    agua .    .       .
      .    .    .      .    agua .    .       .
      .    bobo .      caja agua .    bandera .
      .    .    .      .    agua .    .       .
      CAJA ES   EMPUJA .    agua .    .       .
      AGUA ES   HUNDE  .    agua BANDERA ES   META`,
  },
  {
    titulo: 'LA LLAVE', tema: 'castillo',
    ayuda: 'EMPUJA LA LLAVE HASTA LA PUERTA PARA ABRIRLA.',
    dibujo: `
      BOBO   ES   TÚ     .    muro   .       .       .
      .      .    .      .    muro   .       .       .
      .      bobo llave  .    puerta .       bandera .
      .      .    .      .    muro   .       .       .
      .      .    .      .    muro   .       .       .
      LLAVE  ES   ABRE   .    muro   MURO    ES      DURO
      PUERTA ES   CIERRA .    muro   BANDERA ES      META`,
  },
  {
    titulo: '¡CUIDADO!', tema: 'desierto',
    ayuda: 'EL FUEGO ES MALO: SI LO TOCAS, DESAPARECES. ROMPE LA FRASE Y PASA SIN MIEDO.',
    dibujo: `
      BOBO ES   TÚ    . fuego .       .       .
      .    .    .     . fuego .       .       .
      .    .    FUEGO . fuego .       .       .
      .    .    ES    . fuego .       bandera .
      .    .    MALO  . fuego .       .       .
      .    bobo .     . fuego .       .       .
      .    .    .     . fuego BANDERA ES      META`,
  },
  {
    titulo: 'CAMBIO DE PLANES', tema: 'bosque',
    ayuda: 'AQUÍ NO HAY BANDERA, PERO SÍ UNA COPA. ¡PUES CAMBIA LA FRASE!',
    dibujo: `
      BOBO ES      TÚ .    . .    .
      .    .       .  .    . .    .
      .    COPA    .  .    . .    .
      .    BANDERA ES META . copa .
      .    .       .  .    . .    .
      .    .       .  .    . .    .
      .    .       bobo .  . .    .`,
  },
  {
    titulo: 'ABRACADABRA', tema: 'bosque',
    ayuda: 'SI LA FLOR ES BANDERA... ¡LAS FLORES SE CONVIERTEN EN BANDERAS!',
    dibujo: `
      BOBO ES   TÚ .       .  BANDERA ES   META
      .    .    .  .       .  .       .    .
      .    FLOR ES .       .  .       flor .
      .    .    .  .       .  .       .    .
      .    .    .  BANDERA .  .       .    .
      .    .    .  .       .  .       flor .
      .    bobo .  .       .  .       .    .`,
  },
  {
    titulo: '¿QUIÉN ERES?', tema: 'granja',
    ayuda: '¿Y QUIÉN DICE QUE TIENES QUE SER BOBO? EL PATO ESTÁ MÁS CERCA...',
    dibujo: `
      .    .    .    . muro    muro muro    muro
      .    PATO .    . muro    .    .       muro
      .    BOBO ES  TÚ muro    pato bandera muro
      .    .    .    . muro    .    .       muro
      .    .    .    . muro    muro muro    muro
      .    .    bobo . .       .    .       .
      MURO ES   DURO . .       BANDERA ES   META`,
  },
  {
    titulo: '¿Y EL PREMIO?', tema: 'espacio',
    ayuda: 'NO HAY NINGÚN PREMIO... ¿Y SI LA META FUERAS TÚ?',
    dibujo: `
      BOBO ES   TÚ .    . .    .
      .    .    .  .    . .    .
      .    BOBO ES .    . .    .
      .    .    .  .    . .    .
      .    .    .  META . .    .
      .    .    .  .    . .    .
      .    .    .  .    . bobo .`,
  },
];

export const NUM_LECCIONES = LECCIONES.length;

export function leccion(numero: number): Nivel & { ayuda: string } {
  const l = LECCIONES[numero - 1]!;
  return { ...nivelDeTexto(l.dibujo, l.tema, l.titulo), receta: 'escuela', ayuda: l.ayuda };
}
