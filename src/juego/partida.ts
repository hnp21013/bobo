// Una partida: un nivel, los pasos dados y la posibilidad de deshacerlos todos.

import { MUERTO, S_GANA, type Dir, type Motor, type Regla } from './motor.ts';
import { estadoInicial, motorDe, type Nivel } from './nivel.ts';

/** Lo que ha cambiado en un paso, para que la pantalla lo anime. */
export interface Cambio {
  antes: Uint8Array;
  despues: Uint8Array;
  sucesos: number;
  /** Por qué ha desaparecido cada objeto (los sucesos S_HUNDIDO, S_MUERTE o S_ABIERTO). */
  causa: Uint8Array;
  tumba: Uint8Array;
  /** Reglas que acaban de aparecer y reglas que se han roto. */
  nuevas: Regla[];
  rotas: Regla[];
  dir: Dir;
}

const clave = (r: Regla): string => `${r.sujeto},${r.objeto}`;

export class Partida {
  readonly nivel: Nivel;
  readonly motor: Motor;
  private readonly inicial: Uint8Array;
  private historia: { estado: Uint8Array; dir: Dir }[] = [];
  /** Lo que había antes de empezar de nuevo, por si se pulsó sin querer. */
  private papelera: { historia: { estado: Uint8Array; dir: Dir }[]; estado: Uint8Array } | null = null;
  ganada = false;
  /** Veces que se ha pedido ayuda, deshecho o empezado de nuevo. */
  pistas = 0;
  deshechos = 0;
  reinicios = 0;

  constructor(nivel: Nivel) {
    this.nivel = nivel;
    this.motor = motorDe(nivel);
    this.inicial = estadoInicial(nivel);
  }

  get pasos(): number {
    return this.historia.length;
  }

  /** Los pasos dados, como una ristra de cifras, para guardarlos y seguir otro día. */
  get rastro(): string {
    return this.historia.map((h) => h.dir).join('');
  }

  get perdida(): boolean {
    return !this.ganada && !this.motor.hayTu();
  }

  estado(): Uint8Array {
    return this.motor.estado.slice();
  }

  mueve(dir: Dir): Cambio | null {
    if (this.ganada) return null;
    const antes = this.estado();
    const reglasAntes = this.motor.reglas();
    if (!this.motor.paso(dir)) return null;
    const { sucesos } = this.motor;
    this.historia.push({ estado: antes, dir });
    this.papelera = null;
    this.ganada = (sucesos & S_GANA) !== 0;
    const reglas = this.motor.reglas();
    const habia = new Set(reglasAntes.map(clave));
    const hay = new Set(reglas.map(clave));
    return {
      antes, despues: this.estado(), sucesos, dir,
      causa: this.motor.causa.slice(), tumba: this.motor.tumba.slice(),
      nuevas: reglas.filter((r) => !habia.has(clave(r))),
      rotas: reglasAntes.filter((r) => !hay.has(clave(r))),
    };
  }

  /** Vuelve un paso atrás. Devuelve el tablero que se abandona, o null si ya se está al principio. */
  deshace(): Uint8Array | null {
    const h = this.historia.pop();
    const antes = this.estado();
    if (!h) {
      if (!this.papelera) return null;
      this.historia = this.papelera.historia;
      this.motor.carga(this.papelera.estado);
      this.papelera = null;
      return antes;
    }
    this.motor.carga(h.estado);
    this.ganada = false;
    this.deshechos++;
    return antes;
  }

  reinicia(): void {
    if (!this.historia.length) return;
    this.reinicios++;
    this.papelera = this.ganada ? null : { historia: this.historia, estado: this.estado() };
    this.historia = [];
    this.motor.carga(this.inicial);
    this.ganada = false;
  }

  /** Repite una ristra de pasos guardada. */
  repite(rastro: string): void {
    for (const c of rastro) {
      const d = Number(c);
      if (d >= 0 && d < 4) this.mueve(d as Dir);
    }
  }

  /** Los tableros por los que se ha pasado, del más reciente al primero. */
  *atras(): Generator<Uint8Array> {
    for (let i = this.historia.length - 1; i >= 0; i--) yield this.historia[i]!.estado;
  }

  /** Objetos que hay en una casilla. */
  en(celda: number): number[] {
    const { n, pos, tipo } = this.motor;
    const lista: number[] = [];
    for (let i = 0; i < n; i++) if (pos[i] === celda && pos[i] !== MUERTO) lista.push(tipo[i]!);
    return lista;
  }
}
