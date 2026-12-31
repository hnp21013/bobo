// Tableros diminutos que se juegan solos, para explicar qué hace cada palabra.

import { S_GANA, type Dir } from '../../juego/motor.ts';
import { nivelDeTexto } from '../../juego/nivel.ts';
import { PROP, TXT_Y } from '../../juego/palabras.ts';
import { Partida } from '../../juego/partida.ts';
import { TEMAS } from '../../juego/temas.ts';
import { LADO } from '../../pantalla/fichas.ts';
import { Lienzo } from '../../pantalla/lienzo.ts';
import { pintaTablero, vistaDe } from '../../pantalla/tablero.ts';

interface Guion {
  /** Las dos primeras filas se ven; las demás solo sostienen las reglas. */
  dibujo: string;
  pasos: string;
}

const TU = 'BOBO ES TÚ . . .';
const GUIONES: Record<number | string, Guion> = {
  [PROP.TU]: { dibujo: 'PATO ES TÚ . . .\npato . . . . .', pasos: '000022 00' },
  [PROP.META]: { dibujo: `BANDERA ES META . . .\nbobo . . . bandera .\n${TU}`, pasos: '0000' },
  [PROP.DURO]: { dibujo: `MURO ES DURO . . .\nbobo . . muro . .\n${TU}`, pasos: '0000 0 0' },
  [PROP.EMPUJA]: { dibujo: `ROCA ES EMPUJA . . .\nbobo . roca . . .\n${TU}`, pasos: '0000' },
  [PROP.HUNDE]: { dibujo: `AGUA ES HUNDE . . .\nbobo roca . agua . .\n${TU}\nROCA ES EMPUJA . . .`, pasos: '00 000' },
  [PROP.MALO]: { dibujo: `FUEGO ES MALO . . .\nbobo . . fuego . .\n${TU}`, pasos: '000' },
  [PROP.ABRE]: { dibujo: `LLAVE ES ABRE . . .\nbobo llave . puerta . .\n${TU}\nPUERTA ES CIERRA . . .`, pasos: '00 000' },
  [PROP.CIERRA]: { dibujo: `PUERTA ES CIERRA . . .\nbobo . . puerta . .\n${TU}`, pasos: '0000 0 0' },
  [TXT_Y]: { dibujo: 'PATO Y ROCA ES TÚ .\npato . roca . . .', pasos: '000 22' },
  hundir: { dibujo: `AGUA ES HUNDE . . .\nbobo . FLOR . agua .\n${TU}`, pasos: '0000 0' },
  magia: { dibujo: `ROCA ES . BANDERA bobo .\nroca . roca . roca .\n${TU}`, pasos: '  2' },
  romper: { dibujo: `MURO ES DURO muro . .\n. . bobo . . .\n${TU}`, pasos: '  3' },
};

const RITMO = 420;
const PAUSA = 1500;

export class Demo {
  private readonly guion: Guion;
  private readonly inicio: number;
  readonly l: Lienzo;

  constructor(cual: number | string, inicio: number) {
    this.guion = GUIONES[cual]!;
    this.inicio = inicio;
    this.l = new Lienzo(6 * LADO, 2 * LADO);
  }

  dibuja(t: number, bobo: number): Lienzo {
    const { pasos, dibujo } = this.guion;
    const dura = (pasos.length + 1) * RITMO + PAUSA;
    const hechos = Math.floor((Math.max(0, t - this.inicio) % dura) / RITMO);
    const p = new Partida(nivelDeTexto(dibujo));
    let gana = false;
    let ultimo: Dir = 0;
    for (const c of pasos.slice(0, hechos)) {
      if (c === ' ') continue;
      ultimo = Number(c) as Dir;
      const cambio = p.mueve(ultimo);
      if (cambio && cambio.sucesos & S_GANA) gana = true;
    }
    this.l.borra();
    pintaTablero(this.l, vistaDe(p.motor), TEMAS[0]!, 0, 0, {
      bobo, foto: Math.floor(t / 250), fotoTu: hechos % 2, miraIzquierda: ultimo === 2,
    });
    if (gana && Math.floor(t / 160) % 2) this.l.marco(0, 0, this.l.ancho, this.l.alto, 14, 2);
    return this.l;
  }
}
