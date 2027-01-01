// Arranque: junta la pantalla, los mandos, el sonido y la pantalla que toque en cada momento.

import { CALMA, type App, type Escena } from './escenas/base.ts';
import { Portada } from './escenas/portada.ts';
import { escuchaEntradas } from './entrada.ts';
import { Fabrica } from './fabrica.ts';
import { datos } from './guardado.ts';
import { Interfaz } from './interfaz.ts';
import { Pantalla } from './pantalla.ts';
import { Sonido } from './sonido.ts';

/** Recién llegado a una pantalla no se hace caso a los dedos: suelen ser el segundo toque de uno doble. */
const SORDERA = 170;
/** Sin nada moviéndose bastan unos pocos fotogramas por segundo: el agua, los parpadeos... */
const REPOSO = 80;

class Bobo implements App {
  readonly pantalla: Pantalla;
  readonly ui = new Interfaz();
  readonly sonido = new Sonido();
  readonly fabrica = new Fabrica();
  private escena: Escena;
  private proxima: Escena | null = null;
  private ultimo = 0;
  private despierto = true;

  constructor(canvas: HTMLCanvasElement) {
    this.pantalla = new Pantalla(canvas);
    this.sonido.activo = datos.sonido;
    this.sonido.vibra = datos.vibra;
    this.escena = new Portada(this);

    escuchaEntradas(canvas, this.ui, (x, y) => this.pantalla.aqui(x, y), {
      desliza: (d) => { if (!this.ui.sorda) this.escena.desliza?.(d); this.aviva(); },
      toca: (x, y) => { if (!this.ui.sorda) this.escena.toca?.(x, y); this.aviva(); },
      deshaz: () => { if (!this.ui.sorda) this.escena.deshaz?.(); this.aviva(); },
      tecla: (k) => {
        this.aviva();
        if (this.ui.sorda) return true;
        if (k === 'Escape') { this.escena.atras(); return true; }
        return this.escena.tecla?.(k) ?? false;
      },
      contacto: () => { this.sonido.despierta(); this.aviva(); },
    });

    const recoloca = () => { this.pantalla.ajusta(); this.aviva(); };
    window.addEventListener('resize', recoloca);
    new ResizeObserver(recoloca).observe(canvas);
    document.addEventListener('visibilitychange', () => {
      this.despierto = !document.hidden;
      if (this.despierto) this.aviva();
      else this.sonido.calla();
    });
    requestAnimationFrame((t) => this.bucle(t));
  }

  ve(escena: Escena): void {
    this.proxima = escena;
    this.ui.pulsados.clear();
  }

  /** El botón de atrás de Android. Devuelve falso si ya se puede cerrar el juego. */
  atras(): boolean {
    this.aviva();
    return this.escena.atras();
  }

  /** ¿Sigue en la portada, sin que nadie haya empezado a jugar? */
  get enPortada(): boolean {
    return this.escena instanceof Portada && !this.proxima;
  }

  /** Hace que el próximo fotograma se dibuje sin esperar. */
  private aviva(): void {
    this.ultimo = 0;
  }

  private bucle(t: number): void {
    requestAnimationFrame((q) => this.bucle(q));
    if (!this.despierto) return;
    const ahora = performance.now();
    const p = this.pantalla;
    if (this.proxima) {
      if (!CALMA) p.cambia(ahora, this.proxima.hondura >= this.escena.hondura ? 1 : -1);
      this.escena = this.proxima;
      this.proxima = null;
      this.ui.ensordece(ahora + SORDERA);
      this.ultimo = 0;
    }
    if (!p.cambiando(ahora) && !this.escena.movida?.(ahora) && !this.ui.viva && t - this.ultimo < REPOSO) return;
    this.ultimo = t;

    p.empieza();
    this.ui.empieza(p.l, ahora);
    this.escena.dibuja(ahora);
    p.termina(ahora);
  }
}

const bobo = new Bobo(document.getElementById('pantalla') as HTMLCanvasElement);

// La aplicación de Android llama a boboAtras al pulsar "atrás"; `bobo` sirve para curiosear desde la consola.
Object.assign(window, { bobo, boboAtras: () => bobo.atras() });

// En el navegador, "atrás" vuelve a la pantalla anterior en vez de salirse.
try {
  history.replaceState({ bobo: 0 }, '');
  history.pushState({ bobo: 1 }, '');
  window.addEventListener('popstate', () => {
    if (bobo.atras()) history.pushState({ bobo: 1 }, '');
    else history.back();
  });
} catch { /* dentro de otra página puede no dejar */ }

// Instalado como aplicación, funciona sin conexión. Las versiones nuevas se bajan solas al abrirlo: si
// llegan mientras aún se está en la portada, se cambia en ese momento; si no, para la próxima vez.
if ('serviceWorker' in navigator && isSecureContext && document.querySelector('link[rel=manifest]')) {
  const { serviceWorker } = navigator;
  const esActualizacion = serviceWorker.controller !== null;
  serviceWorker.addEventListener('controllerchange', () => {
    if (esActualizacion && bobo.enPortada) location.reload();
  });
  serviceWorker.register('sw.js').catch(() => {});
}
