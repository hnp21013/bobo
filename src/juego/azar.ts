// Azar repetible: la misma semilla da siempre la misma secuencia, en cualquier móvil.
// Solo usa enteros de 32 bits, así que no depende de cómo redondee cada aparato.

export class Azar {
  private a: number;
  private b: number;
  private c: number;
  private d: number;

  constructor(...semillas: number[]) {
    // Mezcla las semillas (dificultad, nivel, intento...) en cuatro enteros bien revueltos.
    let h = 0x9e3779b9 | 0;
    const siguiente = (): number => {
      h = (h + 0x9e3779b9) | 0;
      let z = h;
      z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
      z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
      return (z ^ (z >>> 16)) | 0;
    };
    for (const s of semillas) {
      h = Math.imul(h ^ (s | 0), 0x01000193) ^ siguiente();
    }
    this.a = siguiente();
    this.b = siguiente();
    this.c = siguiente();
    this.d = siguiente() | 1;
    for (let i = 0; i < 12; i++) this.bruto();
  }

  /** Entero de 32 bits sin signo (algoritmo sfc32). */
  bruto(): number {
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.c = (this.c + t) | 0;
    return t >>> 0;
  }

  /** Entero entre 0 y n-1. */
  hasta(n: number): number {
    return this.bruto() % n;
  }

  /** Entero entre a y b, ambos incluidos. */
  entre(a: number, b: number): number {
    return a + this.hasta(b - a + 1);
  }

  /** Verdadero `n` de cada cien veces. */
  porciento(n: number): boolean {
    return this.hasta(100) < n;
  }

  uno<T>(lista: readonly T[]): T {
    return lista[this.hasta(lista.length)]!;
  }

  /** Baraja la lista en el sitio y la devuelve. */
  baraja<T>(lista: T[]): T[] {
    for (let i = lista.length - 1; i > 0; i--) {
      const j = this.hasta(i + 1);
      const t = lista[i]!;
      lista[i] = lista[j]!;
      lista[j] = t;
    }
    return lista;
  }
}
