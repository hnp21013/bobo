// Mide un nivel: lo resuelve y cuenta qué hace falta para ganarlo.

import {
  type Motor, S_ABIERTO, S_EMPUJON, S_HUNDIDO, S_REGLAS, S_TRANSFORMA, type Dir,
} from '../motor.ts';
import type { Resultado } from '../resolutor.ts';

export interface Medida {
  pasos: number;
  empujones: number;
  /** Veces que la solución crea o rompe una regla. */
  reglas: number;
  hundidos: number;
  abiertos: number;
  transformas: number;
  /** Veces que hay que cambiar de sentido al empujar: distingue un empujón largo de uno pensado. */
  giros: number;
  nodos: number;
  /** Nota global, en "puntos de dificultad". */
  puntos: number;
}

/**
 * Logaritmo en base 2, aproximado con sumas y divisiones exactas. Math.log2 puede redondear distinto
 * en cada aparato, y entonces dos móviles podrían elegir niveles diferentes.
 */
function log2(x: number): number {
  const e = 31 - Math.clz32(x);
  return e + x / 2 ** e - 1;
}

export function mideSolucion(motor: Motor, inicial: Uint8Array, r: Resultado, nodos: number): Medida {
  const m: Medida = {
    pasos: r.pasos.length, empujones: 0, reglas: 0, hundidos: 0, abiertos: 0, transformas: 0, giros: 0,
    nodos, puntos: 0,
  };
  motor.carga(inicial);
  let ultimo: Dir | -1 = -1;
  let seguidos = false;
  for (const p of r.pasos) {
    motor.paso(p);
    const s = motor.sucesos;
    if (s & S_EMPUJON) {
      m.empujones++;
      if (!seguidos || ultimo !== p) m.giros++;
      seguidos = true;
      ultimo = p;
    } else {
      seguidos = false;
    }
    if (s & S_REGLAS) m.reglas++;
    if (s & S_HUNDIDO) m.hundidos++;
    if (s & S_ABIERTO) m.abiertos++;
    if (s & S_TRANSFORMA) m.transformas++;
  }
  // Pesa sobre todo lo que hay que pensar: tandas de empujones y reglas que cambian. Andar pesa poco.
  m.puntos = Math.round(
    10 * (m.pasos * 0.12 + m.empujones * 0.35 + m.giros * 1.3 + (m.reglas + m.hundidos + m.abiertos) * 1.2)
    + 6 * log2(1 + nodos / 8),
  );
  return m;
}
