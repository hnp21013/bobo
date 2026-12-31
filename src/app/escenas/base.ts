// Lo que tienen en común todas las pantallas del juego.

import type { Dir } from '../../juego/motor.ts';
import type { Fabrica } from '../fabrica.ts';
import type { Interfaz } from '../interfaz.ts';
import type { Pantalla } from '../pantalla.ts';
import type { Sonido } from '../sonido.ts';

export interface App {
  readonly pantalla: Pantalla;
  readonly ui: Interfaz;
  readonly sonido: Sonido;
  readonly fabrica: Fabrica;
  /** Cambia de pantalla con un fundido. */
  ve(escena: Escena): void;
}

export interface Escena {
  dibuja(t: number): void;
  /** ¿Hay algo moviéndose deprisa? Si no, se dibuja pocas veces por segundo y se ahorra batería. */
  movida?(t: number): boolean;
  desliza?(dir: Dir): void;
  toca?(x: number, y: number): void;
  /** Con dos dedos, o dejando uno puesto. */
  deshaz?(): void;
  tecla?(nombre: string): boolean;
  /** Botón de atrás de Android. Devuelve falso si ya no hay a dónde volver. */
  atras(): boolean;
}

/** El parpadeo de FLASH 1: cambia cada 16 fotogramas de los 50 por segundo del Spectrum. */
export const flash = (t: number): boolean => Math.floor(t / 320) % 2 === 0;
