// El lienzo de verdad: reparte los píxeles gordos sobre los del móvil, sin suavizar nada.
// Se dibuja en tres capas: la interfaz, el tablero (que puede ir a otro tamaño) y lo que va encima.

import { NADA, RGB } from '../pantalla/colores.ts';
import { Lienzo } from '../pantalla/lienzo.ts';

const PALETA = new Uint32Array(256);
RGB.forEach(([r, g, b], i) => { PALETA[i] = (255 << 24) | (b << 16) | (g << 8) | r; });

class Capa {
  readonly lienzo: Lienzo;
  private readonly canvas = document.createElement('canvas');
  private readonly ctx: CanvasRenderingContext2D;
  private readonly imagen: ImageData;
  private readonly px32: Uint32Array;

  constructor(ancho: number, alto: number) {
    this.lienzo = new Lienzo(ancho, alto);
    this.canvas.width = ancho;
    this.canvas.height = alto;
    this.ctx = this.canvas.getContext('2d')!;
    this.imagen = this.ctx.createImageData(ancho, alto);
    this.px32 = new Uint32Array(this.imagen.data.buffer);
  }

  vuelca(ctx: CanvasRenderingContext2D, x: number, y: number, zoom: number): void {
    const { px } = this.lienzo;
    for (let i = 0; i < px.length; i++) this.px32[i] = PALETA[px[i]!]!;
    this.ctx.putImageData(this.imagen, 0, 0);
    ctx.drawImage(this.canvas, x, y, this.lienzo.ancho * zoom, this.lienzo.alto * zoom);
  }
}

export interface Hueco { x: number; y: number; w: number; h: number }

export class Pantalla {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  /** Píxeles del móvil por cada píxel gordo. */
  zoom = 1;
  ancho = 0;
  alto = 0;
  /** Lo que tapan la cámara o la barra de gestos, en píxeles gordos. */
  margen = { arriba: 0, derecha: 0, abajo: 0, izquierda: 0 };
  private base!: Capa;
  private sobre!: Capa;
  private tablero: Capa | null = null;
  private sitio = { x: 0, y: 0, zoom: 1 };
  private hayTablero = false;
  /** Para el fundido entre pantallas: 0 se ve todo, 1 todo negro. */
  fundido = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.ajusta();
  }

  get l(): Lienzo { return this.base.lienzo; }
  /** La capa de encima, transparente salvo donde se pinte. */
  get encima(): Lienzo { return this.sobre.lienzo; }
  get tumbada(): boolean { return this.ancho > this.alto * 1.15; }

  /** Se llama al empezar y cada vez que se gira el móvil o cambia la ventana. */
  ajusta(): void {
    const dpr = window.devicePixelRatio || 1;
    const caja = this.canvas.getBoundingClientRect();
    const w = Math.max(160, Math.round(caja.width * dpr));
    const h = Math.max(160, Math.round(caja.height * dpr));
    this.canvas.width = w;
    this.canvas.height = h;
    // Que el lado corto tenga algo más de 200 píxeles, como la tele de un Spectrum.
    this.zoom = Math.max(1, Math.floor(Math.min(w, h) / 200));
    this.ancho = Math.ceil(w / this.zoom);
    this.alto = Math.ceil(h / this.zoom);
    this.base = new Capa(this.ancho, this.alto);
    this.sobre = new Capa(this.ancho, this.alto);
    const css = getComputedStyle(document.getElementById('seguro')!);
    const gordos = (px: string) => Math.ceil(((parseFloat(px) || 0) * dpr) / this.zoom);
    this.margen = {
      arriba: gordos(css.paddingTop), derecha: gordos(css.paddingRight),
      abajo: gordos(css.paddingBottom), izquierda: gordos(css.paddingLeft),
    };
  }

  empieza(): void {
    this.sobre.lienzo.borra(NADA);
    this.hayTablero = false;
  }

  /** Cuántos píxeles del móvil tocarían a cada punto de un tablero de ese tamaño en ese hueco. */
  zoomPara(ancho: number, alto: number, hueco: Hueco): number {
    return Math.max(1, Math.floor(Math.min((hueco.w * this.zoom) / ancho, (hueco.h * this.zoom) / alto)));
  }

  /**
   * Reserva un lienzo de ese tamaño y lo coloca centrado en el hueco, tan grande como quepa.
   * Devuelve el lienzo y dónde ha quedado, en píxeles gordos de la interfaz.
   */
  ponTablero(ancho: number, alto: number, hueco: Hueco): { l: Lienzo; en: Hueco } {
    if (!this.tablero || this.tablero.lienzo.ancho !== ancho || this.tablero.lienzo.alto !== alto) this.tablero = new Capa(ancho, alto);
    const z = this.zoom;
    const zoom = this.zoomPara(ancho, alto, hueco);
    const x = Math.round((hueco.x + hueco.w / 2) * z - (ancho * zoom) / 2);
    const y = Math.round((hueco.y + hueco.h / 2) * z - (alto * zoom) / 2);
    this.sitio = { x, y, zoom };
    this.hayTablero = true;
    return { l: this.tablero.lienzo, en: { x: x / z, y: y / z, w: (ancho * zoom) / z, h: (alto * zoom) / z } };
  }

  /** De coordenadas del dedo (CSS) a píxeles gordos. */
  aqui(clientX: number, clientY: number): [number, number] {
    const caja = this.canvas.getBoundingClientRect();
    return [
      ((clientX - caja.left) * (this.canvas.width / caja.width)) / this.zoom,
      ((clientY - caja.top) * (this.canvas.height / caja.height)) / this.zoom,
    ];
  }

  /** Lo junta todo en la pantalla. */
  termina(): void {
    const { ctx, zoom } = this;
    ctx.imageSmoothingEnabled = false;
    this.base.vuelca(ctx, 0, 0, zoom);
    if (this.hayTablero) this.tablero!.vuelca(ctx, this.sitio.x, this.sitio.y, this.sitio.zoom);
    this.sobre.vuelca(ctx, 0, 0, zoom);
    if (this.fundido > 0) {
      // Fundido por bloques de 8 × 8, como si se borraran los atributos.
      ctx.fillStyle = '#000';
      const lado = 8 * zoom;
      const corte = this.fundido * 17;
      for (let y = 0; y * 8 < this.alto; y++) {
        for (let x = 0; x * 8 < this.ancho; x++) {
          if (((x * 7 + y * 11) ^ (x * y)) % 16 < corte) ctx.fillRect(x * lado, y * lado, lado, lado);
        }
      }
    }
  }
}
