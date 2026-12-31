// Dedos y teclado.
//
// En el tablero:
//   - deslizar el dedo da UN paso, por largo que sea el gesto;
//   - si al final del gesto se deja el dedo quieto, se sigue andando hasta que se levante;
//   - tocar con dos dedos a la vez deshace un paso;
//   - dejar el dedo puesto sin moverlo también deshace un paso, y solo uno: quien piensa con el dedo
//     apoyado no tiene que ver cómo se borra todo lo que llevaba hecho;
//   - un toque normal explica lo que hay en la casilla.
// Cada dedo va por su cuenta: con un pulgar apoyado se puede seguir jugando con la otra mano.

import type { Dir } from '../juego/motor.ts';
import type { Interfaz } from './interfaz.ts';

export interface Manejo {
  desliza(dir: Dir): void;
  toca(x: number, y: number): void;
  deshaz(): void;
  tecla(nombre: string): boolean;
  /** Cualquier contacto: sirve para despertar el sonido. */
  contacto(): void;
}

// Botones que se repiten mientras se mantengan pulsados.
const PRIMERA_REPETICION = 260;
const REPETICION = 130;

/** Lo que hay que arrastrar el dedo para que sea un gesto y no un toque, en píxeles CSS. */
const ARRASTRE = 22;
/** Lo que se le perdona a un dedo que quiere estarse quieto. */
const PULSO = 7;
/** Tras dar el paso, cuánto hay que dejar el dedo quieto para seguir andando, y a qué ritmo se anda. */
const PAUSA = 320;
const MARCHA = 170;
/** Cuánto hay que dejar el dedo puesto para deshacer. */
const LARGA = 500;
/** Junto al borde del móvil no cuenta: ahí se apoyan los pulgares para sujetarlo. */
const ORILLA = 26;
/** Dos dedos son un toque doble si llegan casi juntos y se levantan enseguida. */
const JUNTOS = 220;
const TOQUE_DOBLE = 450;

const FLECHAS: Record<string, Dir> = {
  ArrowRight: 0, ArrowDown: 1, ArrowLeft: 2, ArrowUp: 3, d: 0, s: 1, a: 2, w: 3, D: 0, S: 1, A: 2, W: 3,
};

/** Qué está haciendo un dedo. */
type Fase =
  | 'boton'
  /** Acaba de posarse: aún no se sabe qué quiere. */
  | 'posado'
  /** Ya ha dado su paso. */
  | 'deslizado'
  | 'andando'
  /** Ha llegado a la vez que otro. */
  | 'doble'
  /** Ya no hace nada hasta que se levante. */
  | 'gastado';

interface Dedo {
  fase: Fase;
  boton: string;
  /** Desde dónde se mide lo que se mueve. */
  x: number;
  y: number;
  dir: Dir;
  desde: number;
  reloj: ReturnType<typeof setTimeout> | null;
}

export function escuchaEntradas(canvas: HTMLCanvasElement, ui: Interfaz, aqui: (x: number, y: number) => [number, number], m: Manejo): void {
  const dedos = new Map<number, Dedo>();

  const para = (d: Dedo) => {
    if (d.reloj) clearTimeout(d.reloj);
    d.reloj = null;
  };
  /** Hace algo al cabo de un rato, y luego una y otra vez a otro ritmo. */
  const repite = (d: Dedo, accion: () => void, espera: number, ritmo: number) => {
    para(d);
    d.reloj = setTimeout(() => {
      accion();
      repite(d, accion, ritmo, ritmo);
    }, espera);
  };
  const pulsa = (d: Dedo, id: string) => {
    d.fase = 'boton';
    d.boton = id;
    ui.pulsados.add(id);
    const b = ui.boton(id);
    if (b?.repite) {
      b.al();
      repite(d, () => ui.boton(id)?.al(), PRIMERA_REPETICION, REPETICION);
    }
  };
  /** El dedo ha dado su paso: si ahora se queda quieto, se sigue andando. */
  const espera = (d: Dedo) => repite(d, () => {
    d.fase = 'andando';
    m.desliza(d.dir);
  }, PAUSA, MARCHA);

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    m.contacto();
    try { canvas.setPointerCapture(e.pointerId); } catch { /* da igual */ }
    const d: Dedo = { fase: 'posado', boton: '', x: e.clientX, y: e.clientY, dir: 0, desde: performance.now(), reloj: null };
    const b = ui.busca(...aqui(e.clientX, e.clientY));
    if (b) {
      dedos.set(e.pointerId, d);
      pulsa(d, b.id);
      return;
    }
    // ¿Es el segundo dedo de un toque doble?
    const otro = [...dedos.values()].find((q) => q.fase === 'posado' && d.desde - q.desde < JUNTOS);
    if (otro) {
      para(otro);
      otro.fase = d.fase = 'doble';
    } else if (e.clientX > ORILLA && e.clientX < window.innerWidth - ORILLA) {
      d.reloj = setTimeout(() => {
        d.fase = 'gastado';
        m.deshaz();
      }, LARGA);
    }
    dedos.set(e.pointerId, d);
  });

  canvas.addEventListener('pointermove', (e) => {
    const d = dedos.get(e.pointerId);
    if (!d) return;
    e.preventDefault();
    if (d.fase === 'boton') {
      const b = ui.busca(...aqui(e.clientX, e.clientY));
      if (b?.id === d.boton) return;
      const grupo = ui.boton(d.boton)?.grupo;
      if (grupo && b?.grupo === grupo) {
        // Sin levantar el dedo se puede pasar de una flecha a otra.
        ui.pulsados.delete(d.boton);
        para(d);
        pulsa(d, b.id);
      } else if (!grupo) {
        ui.pulsados.delete(d.boton);
        para(d);
        d.fase = 'gastado';
      }
      return;
    }
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    const lejos = Math.max(Math.abs(dx), Math.abs(dy));
    const aqui2 = () => { d.x = e.clientX; d.y = e.clientY; };
    if (d.fase === 'doble') {
      if (lejos >= ARRASTRE) for (const q of dedos.values()) if (q.fase === 'doble') q.fase = 'gastado';
    } else if (d.fase === 'deslizado') {
      // Mientras el dedo siga moviéndose es el mismo gesto: ni un paso más.
      if (lejos < PULSO) return;
      aqui2();
      espera(d);
    } else if (d.fase === 'posado' || d.fase === 'andando') {
      if (d.fase === 'posado' && lejos >= PULSO) para(d); // ya no es una pulsación larga
      if (lejos < ARRASTRE) return;
      const dir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3;
      const gira = d.fase === 'andando' && dir !== d.dir;
      const empieza = d.fase === 'posado';
      aqui2();
      if (!gira && !empieza) return;
      d.dir = dir;
      m.desliza(dir);
      if (empieza) {
        d.fase = 'deslizado';
        espera(d);
      } else repite(d, () => m.desliza(d.dir), PAUSA, MARCHA); // andando, basta con mover el dedo para girar
    }
  });

  const fin = (e: PointerEvent, cancelado: boolean) => {
    const d = dedos.get(e.pointerId);
    if (!d) return;
    dedos.delete(e.pointerId);
    para(d);
    if (d.fase === 'boton') {
      ui.pulsados.delete(d.boton);
      const b = ui.boton(d.boton);
      if (b && !b.repite && !cancelado && ui.busca(...aqui(e.clientX, e.clientY))?.id === b.id) b.al();
    } else if (cancelado) {
      for (const q of dedos.values()) if (q.fase === 'doble') q.fase = 'gastado';
    } else if (d.fase === 'posado') {
      m.toca(...aqui(e.clientX, e.clientY));
    } else if (d.fase === 'doble') {
      // Cuenta al levantar el primero de los dos; el otro ya no hace nada.
      for (const q of dedos.values()) if (q.fase === 'doble') q.fase = 'gastado';
      if (performance.now() - d.desde < TOQUE_DOBLE) m.deshaz();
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
    for (const d of dedos.values()) para(d);
    dedos.clear();
    ui.pulsados.clear();
  });
}
