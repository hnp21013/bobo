// Resolutor: encuentra la solución más sencilla de un nivel, o demuestra que no la tiene.
//
// "Sencilla" es la que menos veces obliga a cambiar de pieza: empujar la misma roca seis casillas es
// una sola idea; mover un poco esta, luego aquella y luego otra vez esta son tres.

import { DIRS, MUERTO, B_TU, type Dir, type Motor } from './motor.ts';
import { Explorador, SIN_PIEZA, VICTORIA } from './explorador.ts';
import { esencia } from './esencia.ts';

export interface Jugada {
  /** Casilla desde la que se hace el movimiento que cambia algo, o MUERTO si es desde donde se esté. */
  desde: number;
  dir: Dir;
}

export interface Sencilla {
  jugadas: Jugada[];
  /** Otras maneras de hacer la última: a una bandera se puede entrar por cualquier lado. */
  finales: Jugada[];
  /** Por cada jugada, su número en el mapa del explorador. */
  aristas: number[];
  /** Veces que hay que cambiar de pieza, contando la primera. */
  cambios: number;
  /** Cuántas piezas distintas se empujan. */
  piezas: number;
}

export interface Solucion {
  estado: 'resuelto' | 'imposible' | 'desconocido';
  /** Todos los pasos, uno a uno. */
  pasos: Dir[];
}

export class Resolutor {
  readonly ex: Explorador;
  private nivel = new Int16Array(0);
  private viene = new Int32Array(0);
  private por = new Int32Array(0);

  constructor(max = 12000) {
    this.ex = new Explorador(max);
  }

  resuelve(ancho: number, alto: number, estado: Uint8Array): Solucion {
    const e = esencia(ancho, alto, estado);
    const completo = this.ex.explora(e.motor, e.estado);
    const s = this.ex.gana ? this.masSencilla(e.motor.n) : null;
    if (!s) return { estado: completo ? 'imposible' : 'desconocido', pasos: [] };
    // Entre las maneras de rematar, la que obligue a andar menos.
    let pasos = pasosDe(e.motor, e.estado, s.jugadas);
    for (const f of s.finales) {
      const otros = pasosDe(e.motor, e.estado, [...s.jugadas.slice(0, -1), f]);
      if (otros.length < pasos.length) pasos = otros;
    }
    return { estado: 'resuelto', pasos };
  }

  /**
   * La solución con menos cambios de pieza del mapa que acaba de hacer el explorador, y entre esas la
   * de menos empujones. `piezas` es cuántos objetos hay en ese mapa.
   */
  masSencilla(piezas: number): Sencilla | null {
    const { ex } = this;
    // Cada estado de esta búsqueda es un nodo más la última pieza empujada ("ninguna" y "andando" también cuentan).
    const variantes = piezas + 2;
    const total = ex.nodos * variantes;
    if (this.nivel.length < total) {
      this.nivel = new Int16Array(total * 2);
      this.viene = new Int32Array(total * 2);
      this.por = new Int32Array(total * 2);
    }
    const { nivel, viene, por } = this;
    nivel.fill(-1, 0, total);
    const inicio = ex.inicio * variantes + piezas;
    let ahora = [inicio];
    nivel[inicio] = 0;
    viene[inicio] = -1;
    for (let g = 0; ahora.length; g++) {
      const luego: number[] = [];
      for (let k = 0; k < ahora.length; k++) {
        const s = ahora[k]!;
        if (nivel[s] !== g) continue;
        const nodo = Math.floor(s / variantes);
        const previa = s - nodo * variantes;
        const fin = ex.primera[nodo + 1]!;
        for (let j = ex.primera[nodo]!; j < fin; j++) {
          const y = ex.hasta[j]!;
          if (y === VICTORIA) {
            const aristas = [j];
            for (let q = s; viene[q]! >= 0; q = viene[q]!) aristas.unshift(por[q]!);
            const jugada = (a: number): Jugada => ({ desde: ex.desde[a]!, dir: ex.dir[a] as Dir });
            const finales: Jugada[] = [];
            for (let f = j + 1; f < fin; f++) if (ex.hasta[f] === VICTORIA && ex.pieza[f] === ex.pieza[j]) finales.push(jugada(f));
            return {
              aristas, finales, jugadas: aristas.map(jugada),
              cambios: g + 1, piezas: new Set(aristas.map((a) => ex.pieza[a])).size,
            };
          }
          const pieza = ex.pieza[j] === SIN_PIEZA ? piezas + 1 : ex.pieza[j]!;
          const t = y * variantes + pieza;
          const coste = pieza === previa ? g : g + 1;
          if (nivel[t]! >= 0 && nivel[t]! <= coste) continue;
          nivel[t] = coste;
          viene[t] = s;
          por[t] = j;
          (coste === g ? ahora : luego).push(t);
        }
      }
      ahora = luego;
    }
    return null;
  }
}

/** Traduce unas jugadas a pasos, uno a uno. */
export function pasosDe(m: Motor, inicial: Uint8Array, jugadas: readonly Jugada[]): Dir[] {
  const pasos: Dir[] = [];
  m.carga(inicial);
  for (const { desde, dir } of jugadas) {
    for (const p of desde === MUERTO ? [dir] : [...camino(m, desde), dir]) {
      m.paso(p);
      pasos.push(p);
    }
  }
  return pasos;
}

/** Pasos para que TÚ llegue a esa casilla pisando solo suelo libre. */
function camino(m: Motor, hasta: number): Dir[] {
  const { n, pos, tipo, bits, celdas, vecino, rejilla } = m;
  let inicio = MUERTO;
  for (let i = 0; i < n; i++) if (pos[i] !== MUERTO && bits[tipo[i]!]! & B_TU) inicio = pos[i]!;
  if (inicio === hasta) return [];
  m.llenaRejilla();
  const viene = new Int8Array(celdas).fill(-1);
  viene[inicio] = 4;
  const cola = [inicio];
  for (let k = 0; k < cola.length; k++) {
    const c = cola[k]!;
    for (const d of DIRS) {
      const v = vecino[d * celdas + c]!;
      if (v === MUERTO || viene[v]! >= 0 || rejilla[v] !== 0) continue;
      viene[v] = d;
      if (v === hasta) {
        const pasos: Dir[] = [];
        for (let x = v; x !== inicio;) {
          const dd = viene[x] as Dir;
          pasos.unshift(dd);
          x = vecino[((dd + 2) % 4) * celdas + x]!;
        }
        return pasos;
      }
      cola.push(v);
    }
  }
  throw new Error('No hay camino'); // no puede pasar: el explorador ya ha llegado hasta ahí
}
