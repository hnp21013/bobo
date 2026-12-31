// Dedos y teclado. Un dedo puede pulsar un botón, deslizarse para moverse o tocar una casilla.

import type { Dir } from '../juego/motor.ts';
import type { Interfaz } from './interfaz.ts';

export interface Manejo {
  desliza(dir: Dir): void;
  toca(x: number, y: number): void;
  tecla(nombre: string): boolean;
  /** Cualquier contacto: sirve para despertar el sonido. */
  contacto(): void;
}

const PRIMERA_REPETICION = 260;
const REPETICION = 130;
/** Lo que hay que arrastrar el dedo para dar un paso, en píxeles CSS. */
const ARRASTRE = 24;

const FLECHAS: Record<string, Dir> = {
  ArrowRight: 0, ArrowDown: 1, ArrowLeft: 2, ArrowUp: 3, d: 0, s: 1, a: 2, w: 3, D: 0, S: 1, A: 2, W: 3,
};

interface Dedo {
  boton: string | null;
  x: number;
  y: number;
  movido: boolean;
  reloj: ReturnType<typeof setTimeout> | null;
}

export function escuchaEntradas(canvas: HTMLCanvasElement, ui: Interfaz, aqui: (x: number, y: number) => [number, number], m: Manejo): void {
  const dedos = new Map<number, Dedo>();

  const suelta = (d: Dedo) => {
    if (d.reloj) clearTimeout(d.reloj);
    d.reloj = null;
  };
  /** Mientras se mantenga el dedo, repite cada vez más seguido. */
  const repite = (d: Dedo, accion: () => void, espera = PRIMERA_REPETICION) => {
    suelta(d);
    d.reloj = setTimeout(() => {
      accion();
      repite(d, accion, REPETICION);
    }, espera);
  };
  const pulsa = (d: Dedo, id: string) => {
    d.boton = id;
    ui.pulsados.add(id);
    const b = ui.boton(id);
    if (b?.repite) {
      b.al();
      repite(d, () => ui.boton(id)?.al());
    }
  };

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    m.contacto();
    try { canvas.setPointerCapture(e.pointerId); } catch { /* da igual */ }
    const d: Dedo = { boton: null, x: e.clientX, y: e.clientY, movido: false, reloj: null };
    dedos.set(e.pointerId, d);
    const b = ui.busca(...aqui(e.clientX, e.clientY));
    if (b) pulsa(d, b.id);
  });

  canvas.addEventListener('pointermove', (e) => {
    const d = dedos.get(e.pointerId);
    if (!d) return;
    e.preventDefault();
    if (d.boton) {
      const b = ui.busca(...aqui(e.clientX, e.clientY));
      if (b?.id === d.boton) return;
      const grupo = ui.boton(d.boton)?.grupo;
      if (grupo && b?.grupo === grupo) {
        // Sin levantar el dedo se puede pasar de una flecha a otra.
        ui.pulsados.delete(d.boton);
        suelta(d);
        pulsa(d, b.id);
      } else if (!grupo) {
        ui.pulsados.delete(d.boton);
        suelta(d);
        d.boton = null;
        d.movido = true;
        d.x = e.clientX;
        d.y = e.clientY;
      }
      return;
    }
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < ARRASTRE) return;
    const dir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3;
    d.x = e.clientX;
    d.y = e.clientY;
    d.movido = true;
    m.desliza(dir);
    repite(d, () => m.desliza(dir), PRIMERA_REPETICION + 80);
  });

  const fin = (e: PointerEvent, cancelado: boolean) => {
    const d = dedos.get(e.pointerId);
    if (!d) return;
    dedos.delete(e.pointerId);
    suelta(d);
    if (d.boton) {
      ui.pulsados.delete(d.boton);
      const b = ui.boton(d.boton);
      if (b && !b.repite && !cancelado && ui.busca(...aqui(e.clientX, e.clientY))?.id === b.id) b.al();
    } else if (!d.movido && !cancelado) {
      m.toca(...aqui(e.clientX, e.clientY));
    }
  };
  canvas.addEventListener('pointerup', (e) => fin(e, false));
  canvas.addEventListener('pointercancel', (e) => fin(e, true));
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    m.contacto();
    const dir = FLECHAS[e.key];
    if (m.tecla(e.key)) e.preventDefault();
    else if (dir !== undefined) {
      e.preventDefault();
      m.desliza(dir);
    }
  });
  window.addEventListener('blur', () => {
    for (const d of dedos.values()) suelta(d);
    dedos.clear();
    ui.pulsados.clear();
  });
}
