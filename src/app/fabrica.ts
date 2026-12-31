// Pide niveles y pistas al trabajador en segundo plano, y va preparando los siguientes.

import { estaPreparado, genera } from '../juego/generador/generador.ts';
import { NUM_LECCIONES, leccion } from '../juego/escuela.ts';
import type { Nivel } from '../juego/nivel.ts';
import { buscaPista, type Pista } from '../juego/pista.ts';
import type { Encargo } from './obrero.ts';

/** El código del trabajador, que `construir.ts` mete aquí como texto. */
declare const __OBRERO__: string;

type SinId<T> = T extends { id: number } ? Omit<T, 'id'> : never;

/** Modo de juego: la escuela o una de las dificultades. */
export const ESCUELA = -1;

/** Un trabajador en segundo plano que va haciendo encargos, de uno en uno. */
class Obrero {
  private obrero: Worker | null = null;
  private readonly espera = new Map<number, { bien: (v: never) => void; mal: (e: Error) => void }>();
  private siguienteId = 1;

  constructor() {
    try {
      const url = URL.createObjectURL(new Blob([__OBRERO__], { type: 'text/javascript' }));
      this.obrero = new Worker(url);
      this.obrero.onmessage = (e: MessageEvent<{ id: number; valor?: never; error?: string }>) => {
        const p = this.espera.get(e.data.id);
        this.espera.delete(e.data.id);
        if (e.data.error !== undefined) p?.mal(new Error(e.data.error));
        else p?.bien(e.data.valor as never);
      };
      this.obrero.onerror = () => this.falla();
    } catch {
      this.obrero = null;
    }
  }

  /** Si el trabajador falla, se hace todo aquí mismo: algún tirón, pero se puede jugar. */
  private falla(): void {
    this.obrero?.terminate();
    this.obrero = null;
    for (const p of this.espera.values()) p.mal(new Error('El trabajador ha fallado'));
    this.espera.clear();
  }

  encarga<T>(encargo: SinId<Encargo>, aMano: () => T): Promise<T> {
    const luego = () => new Promise<T>((bien, mal) => {
      setTimeout(() => {
        try { bien(aMano()); } catch (e) { mal(e as Error); }
      }, 30);
    });
    if (!this.obrero) return luego();
    const id = this.siguienteId++;
    return new Promise<T>((bien, mal) => {
      this.espera.set(id, { bien: bien as never, mal });
      this.obrero!.postMessage({ ...encargo, id });
    }).catch(luego);
  }
}

export class Fabrica {
  /** Uno inventa niveles y otro piensa las pistas: así una pista no tiene que esperar a que se acabe un nivel. */
  private readonly inventor = new Obrero();
  private readonly pensador = new Obrero();
  private readonly hechos = new Map<string, Promise<Nivel>>();

  /** ¿Existe ese nivel? La escuela se acaba; las dificultades no. */
  existe(modo: number, numero: number): boolean {
    return numero >= 1 && (modo !== ESCUELA || numero <= NUM_LECCIONES);
  }

  nivel(modo: number, numero: number): Promise<Nivel> {
    const clave = `${modo}/${numero}`;
    let p = this.hechos.get(clave);
    if (!p) {
      if (modo === ESCUELA) p = Promise.resolve(leccion(numero));
      else if (estaPreparado(modo, numero)) p = Promise.resolve(genera(modo, numero));
      else p = this.inventor.encarga({ orden: 'genera', dif: modo, numero }, () => genera(modo, numero));
      p.catch(() => this.hechos.delete(clave));
      this.hechos.set(clave, p);
      if (this.hechos.size > 40) this.hechos.delete(this.hechos.keys().next().value!);
    }
    return p;
  }

  /** Va haciendo los dos niveles siguientes mientras se juega. */
  adelanta(modo: number, numero: number): void {
    for (let n = numero + 1; n <= numero + 2; n++) if (this.existe(modo, n)) this.nivel(modo, n).catch(() => {});
  }

  pista(nivel: Nivel, estado: Uint8Array, atras: Uint8Array[]): Promise<Pista> {
    return this.pensador.encarga({ orden: 'pista', nivel, estado, atras }, () => buscaPista(nivel, estado, atras));
  }
}
