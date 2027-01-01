// Sonidos de altavoz de un bit: ondas cuadradas y poco más. Se fabrican al vuelo, sin archivos.

type Nota = readonly [frecuencia: number, segundos: number];

const DO = 523.25;
const nota = (semitonos: number): number => DO * 2 ** (semitonos / 12);

export class Sonido {
  activo = true;
  vibra = true;
  private ctx: AudioContext | null = null;
  private salida: GainNode | null = null;

  /** Los navegadores solo dejan sonar después de que alguien toque la pantalla. */
  despierta(): void {
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext({ latencyHint: 'interactive' });
        this.salida = this.ctx.createGain();
        this.salida.gain.value = 0.16;
        this.salida.connect(this.ctx.destination);
      }
      if (this.ctx.state !== 'running') void this.ctx.resume();
    } catch {
      this.ctx = null; // sin sonido se puede jugar igual
    }
  }

  calla(): void {
    if (this.ctx?.state === 'running') void this.ctx.suspend();
  }

  private pitido(f0: number, dura: number, en = 0, f1 = f0, volumen = 1): void {
    if (!this.activo || !this.ctx || !this.salida || this.ctx.state === 'suspended') return;
    const t = this.ctx.currentTime + en;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'square';
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dura);
    g.gain.setValueAtTime(volumen, t);
    g.gain.setValueAtTime(volumen, t + dura * 0.7);
    g.gain.linearRampToValueAtTime(0, t + dura);
    o.connect(g).connect(this.salida);
    o.start(t);
    o.stop(t + dura + 0.02);
  }

  private melodia(notas: readonly Nota[], en = 0, volumen = 1): void {
    let t = en;
    for (const [f, d] of notas) {
      if (f > 0) this.pitido(f, d * 0.92, t, f, volumen);
      t += d;
    }
  }

  tiembla(patron: number | number[]): void {
    if (!this.vibra) return;
    try {
      navigator.vibrate?.(patron);
    } catch { /* hay sitios donde está prohibido */ }
  }

  paso(): void { this.pitido(180, 0.018, 0, 120, 0.45); }
  empuja(): void { this.pitido(95, 0.05, 0, 70, 0.8); this.tiembla(8); }
  tope(): void { this.pitido(60, 0.03, 0, 50, 0.5); }
  boton(): void { this.pitido(880, 0.025, 0, 880, 0.5); this.tiembla(6); }
  deshace(): void { this.pitido(300, 0.05, 0, 620, 0.5); }
  /** Una nota por palabra, y otra más alta cuando la frase hace efecto. */
  reglaNueva(): void { this.melodia([[nota(0), 0.065], [nota(4), 0.065], [nota(7), 0.065], [nota(12), 0.12]]); this.tiembla(25); }
  reglaRota(): void { this.melodia([[nota(7), 0.05], [nota(3), 0.05], [nota(-2), 0.09]]); this.tiembla(15); }
  hunde(): void { this.pitido(420, 0.22, 0, 60, 0.8); this.tiembla(20); }
  abre(): void { this.melodia([[nota(12), 0.04], [0, 0.02], [nota(12), 0.04], [nota(19), 0.12]]); this.tiembla(20); }
  muere(): void { this.melodia([[nota(3), 0.09], [nota(1), 0.09], [nota(-1), 0.09], [nota(-6), 0.25]]); this.tiembla([30, 40, 60]); }
  estrella(): void { this.melodia([[nota(19), 0.04], [nota(24), 0.1]], 0, 0.6); }
  pista(): void { this.melodia([[nota(9), 0.07], [nota(14), 0.12]], 0, 0.8); }

  transforma(): void {
    for (let i = 0; i < 9; i++) this.pitido(nota((i * 5) % 14 + i), 0.035, i * 0.032, nota(i * 2), 0.7);
    this.tiembla(30);
  }

  gana(): void {
    this.melodia([
      [nota(0), 0.09], [nota(4), 0.09], [nota(7), 0.09], [nota(12), 0.16], [nota(7), 0.08], [nota(12), 0.3],
    ]);
    this.melodia([[nota(-12), 0.18], [nota(-5), 0.18], [nota(-12), 0.16], [nota(0), 0.3]], 0, 0.45);
    this.tiembla([20, 40, 20, 40, 60]);
  }

  /** El ruido de cargar una cinta: primero el tono guía y luego los datos. */
  cinta(segundos: number, conGuia: boolean): void {
    if (!this.activo || !this.ctx || !this.salida || this.ctx.state === 'suspended') return;
    const hz = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, Math.floor(hz * segundos), hz);
    const datos = buffer.getChannelData(0);
    let i = 0;
    let signo = 1;
    const pulso = (micros: number) => {
      const n = Math.max(1, Math.round((micros * hz) / 1e6));
      for (let k = 0; k < n && i < datos.length; k++) datos[i++] = signo * 0.5;
      signo = -signo;
    };
    const guia = conGuia ? datos.length * 0.5 : 0;
    while (i < guia) pulso(619);
    while (i < datos.length) {
      const largo = Math.random() < 0.5 ? 489 : 244;
      pulso(largo);
      pulso(largo);
    }
    const fuente = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    g.gain.value = 0.32;
    fuente.buffer = buffer;
    fuente.connect(g).connect(this.salida);
    fuente.start();
  }
}
