// Pistas: qué empujar ahora, o cuánto hay que deshacer si ya no se puede ganar.

import { B_TU, MUERTO, S_GANA, type Dir, type Motor } from './motor.ts';
import { motorDe, type Nivel } from './nivel.ts';
import { Resolutor } from './resolutor.ts';

export type Pista =
  /** Todos los pasos hasta ganar desde donde se está. */
  | { tipo: 'plan'; pasos: Dir[] }
  /** Desde aquí no hay solución: hay que deshacer tantos pasos. */
  | { tipo: 'atasco'; deshacer: number }
  | { tipo: 'ni idea' };

export interface Consejo {
  /** Todos los pasos que hay que dar para seguirlo. */
  pasos: Dir[];
  /** En qué sentido va el último, que es cuando pasa algo. */
  dir: Dir;
  gana: boolean;
  /** Si se mueven varios a la vez no hay un camino que dibujar: son todo pasos en el mismo sentido. */
  varios: boolean;
}

/** Tableros que se miran como mucho. Los niveles del generador caben de sobra; los de la escuela, casi todos. */
const MAX = 24000;
let resolutor: Resolutor | null = null;

/** `atras` son los tableros anteriores, del más reciente al primero. */
export function buscaPista(nivel: Nivel, estado: Uint8Array, atras: readonly Uint8Array[]): Pista {
  resolutor ??= new Resolutor(MAX);
  const r = resolutor.resuelve(nivel.ancho, nivel.alto, estado);
  if (r.estado === 'resuelto') return { tipo: 'plan', pasos: r.pasos };

  // Si un tablero tiene solución, todos los anteriores también: se busca el último por mitades.
  let malo = 0; // con cuántos pasos deshechos seguro que no
  let bueno = atras.length; // y con cuántos sí
  if (!bueno) return { tipo: 'ni idea' };
  while (bueno - malo > 1) {
    const medio = (bueno + malo) >> 1;
    if (resolutor.resuelve(nivel.ancho, nivel.alto, atras[medio - 1]!).estado === 'resuelto') bueno = medio;
    else malo = medio;
  }
  return { tipo: 'atasco', deshacer: bueno };
}

/**
 * Recuerda el plan completo mientras el jugador lo va siguiendo. Así cada pista continúa la
 * anterior en vez de cambiar de idea, y no hay que esperar.
 */
export class Consejero {
  private readonly motor: Motor;
  private pasos: Dir[] = [];
  /** Por cada tablero del plan, qué paso toca dar. */
  private readonly donde = new Map<string, number>();

  constructor(nivel: Nivel) {
    this.motor = motorDe(nivel);
  }

  aprende(estado: Uint8Array, pasos: Dir[]): void {
    this.pasos = pasos;
    this.donde.clear();
    this.motor.carga(estado);
    pasos.forEach((p, i) => {
      this.donde.set(this.motor.estado.join(), i);
      this.motor.paso(p);
    });
  }

  /** Lo siguiente que hay que hacer, si ese tablero está en el plan. */
  consejo(estado: Uint8Array): Consejo | null {
    const i = this.donde.get(estado.join());
    if (i === undefined) return null;
    const { motor } = this;
    motor.carga(estado);
    const varios = this.cuantosSon() > 1;
    const pasos: Dir[] = [];
    for (const p of this.pasos.slice(i)) {
      if (varios && pasos.length && p !== pasos[0]) break;
      motor.paso(p);
      pasos.push(p);
      if (motor.sucesos !== 0) break;
    }
    return pasos.length ? { pasos, dir: pasos[pasos.length - 1]!, gana: (motor.sucesos & S_GANA) !== 0, varios } : null;
  }

  private cuantosSon(): number {
    const { n, pos, tipo, bits } = this.motor;
    let cuantos = 0;
    for (let i = 0; i < n; i++) if (pos[i] !== MUERTO && bits[tipo[i]!]! & B_TU) cuantos++;
    return cuantos;
  }
}
