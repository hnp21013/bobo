// Pistas: qué empujar ahora, o cuánto hay que deshacer si ya no se puede ganar.

import { S_GANA, type Dir, type Motor } from './motor.ts';
import { estadoInicial, motorDe, type Nivel } from './nivel.ts';
import { Resolutor, type Resultado } from './resolutor.ts';

export type Pista =
  /** Todos los pasos hasta ganar desde donde se está. */
  | { tipo: 'plan'; pasos: Dir[] }
  /** Desde aquí no hay solución: hay que deshacer tantos pasos. */
  | { tipo: 'atasco'; deshacer: number }
  | { tipo: 'ni idea' };

export interface Consejo {
  /** Por dónde ir... */
  camino: Dir[];
  /** ...y en qué sentido moverse al llegar, que es cuando pasa algo. */
  dir: Dir;
  gana: boolean;
}

const MAX_PARTE = 2000;
const MAX_TODO = 4000;

/** `atras` son los tableros anteriores, del más reciente al primero. */
export function buscaPista(nivel: Nivel, estado: Uint8Array, atras: readonly Uint8Array[]): Pista {
  const resolutor = new Resolutor(motorDe(nivel));
  const origen = estadoInicial(nivel);

  const resuelve = (e: Uint8Array): Resultado | null => {
    const plan = resolutor.resuelvePorPartes(e, nivel.partes, nivel.alFinal, MAX_PARTE, origen);
    const libre = resolutor.resuelve(e, MAX_TODO, plan.estado === 'resuelto' ? plan.coste : Infinity);
    if (libre.estado === 'resuelto') return libre;
    return plan.estado === 'resuelto' ? plan : null;
  };

  const r = resuelve(estado);
  if (r) return { tipo: 'plan', pasos: r.pasos };

  // Si un tablero tiene solución, todos los anteriores también: se busca el último por mitades.
  let malo = 0; // con cuántos pasos deshechos seguro que no
  let bueno = atras.length; // y con cuántos sí
  if (!bueno) return { tipo: 'ni idea' };
  while (bueno - malo > 1) {
    const medio = (bueno + malo) >> 1;
    if (resuelve(atras[medio - 1]!)) bueno = medio;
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
    this.motor.carga(estado);
    const camino: Dir[] = [];
    for (const p of this.pasos.slice(i)) {
      this.motor.paso(p);
      if (this.motor.sucesos !== 0) return { camino, dir: p, gana: (this.motor.sucesos & S_GANA) !== 0 };
      camino.push(p);
    }
    return null;
  }
}
