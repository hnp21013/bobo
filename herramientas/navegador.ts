// Maneja un Chrome de verdad, sin ventana, como si fuera un móvil Android: toca, desliza y hace fotos.
// Usa un perfil temporal propio; no toca el Chrome de nadie. Conviene un navegador por página: las
// pestañas que no están a la vista no se animan.
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CANDIDATOS = [
  process.env['CHROME'], 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];
export const chrome = (): string | undefined => CANDIDATOS.find((c) => c && existsSync(c));

export const pausa = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms); });

export interface Aparato { w: number; h: number; dpr: number }
export const MOVIL: Aparato = { w: 412, h: 915, dpr: 2.625 };
export const TUMBADO: Aparato = { w: 915, h: 412, dpr: 2.625 };

export class Navegador {
  private proceso!: ChildProcess;
  private perfil!: string;
  private puerto = '';

  static async abre(): Promise<Navegador> {
    const n = new Navegador();
    const exe = chrome();
    if (!exe) throw new Error('No encuentro Chrome ni Edge');
    n.perfil = mkdtempSync(join(tmpdir(), 'bobo-chrome-'));
    n.proceso = spawn(exe, [
      '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${n.perfil}`, '--no-first-run', '--no-default-browser-check',
      '--disable-extensions', '--mute-audio', '--autoplay-policy=no-user-gesture-required', 'about:blank',
    ], { stdio: 'ignore' });
    const archivo = join(n.perfil, 'DevToolsActivePort');
    for (let i = 0; i < 100 && !existsSync(archivo); i++) await pausa(100);
    await pausa(100);
    n.puerto = readFileSync(archivo, 'utf8').split('\n')[0]!;
    return n;
  }

  async pagina(url: string, aparato: Aparato): Promise<Pagina> {
    const r = await fetch(`http://127.0.0.1:${this.puerto}/json/new?about:blank`, { method: 'PUT' });
    const { webSocketDebuggerUrl } = await r.json() as { webSocketDebuggerUrl: string };
    const p = new Pagina(new WebSocket(webSocketDebuggerUrl));
    await p.prepara(aparato);
    await p.manda('Page.navigate', { url });
    await p.espera('!!window.bobo');
    return p;
  }

  async cierra(): Promise<void> {
    const fin = new Promise((r) => { this.proceso.once('exit', r); });
    this.proceso.kill();
    await Promise.race([fin, pausa(3000)]);
    await pausa(200);
    try { rmSync(this.perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* ya lo borrará Windows */ }
  }
}

export class Pagina {
  private readonly ws: WebSocket;
  private id = 0;
  private readonly pendientes = new Map<number, (r: { result?: unknown; error?: { message: string } }) => void>();
  readonly errores: string[] = [];
  aparato!: Aparato;

  constructor(ws: WebSocket) {
    this.ws = ws;
  }

  async prepara(aparato: Aparato): Promise<void> {
    await new Promise((bien, mal) => { this.ws.onopen = bien; this.ws.onerror = mal; });
    this.ws.onmessage = (e) => {
      const m = JSON.parse(String(e.data));
      if (m.id) { this.pendientes.get(m.id)?.(m); this.pendientes.delete(m.id); }
      let error = '';
      if (m.method === 'Runtime.exceptionThrown') error = m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text;
      if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') error = m.params.entry.text;
      if (error && !this.errores.includes(error)) this.errores.push(error);
    };
    await this.manda('Page.enable');
    await this.manda('Runtime.enable');
    await this.manda('Log.enable');
    await this.gira(aparato);
    await this.manda('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  }

  async gira(a: Aparato): Promise<void> {
    this.aparato = a;
    await this.manda('Emulation.setDeviceMetricsOverride', { width: a.w, height: a.h, deviceScaleFactor: a.dpr, mobile: true });
    await pausa(150);
  }

  manda<T = Record<string, unknown>>(method: string, params: object = {}): Promise<T> {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((bien, mal) => {
      this.pendientes.set(id, (r) => (r.error ? mal(new Error(`${method}: ${r.error.message}`)) : bien(r.result as T)));
    });
  }

  async evalua<T>(js: string): Promise<T> {
    const r = await this.manda<{ result: { value: T }; exceptionDetails?: { exception?: { description?: string } } }>('Runtime.evaluate', { expression: js, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(`${js}\n${r.exceptionDetails.exception?.description}`);
    return r.result.value;
  }

  /** Vuelve a cargar la página, como al cerrar el juego y abrirlo otra vez. */
  async recarga(): Promise<void> {
    await this.evalua('window.bobo = undefined');
    await this.manda('Page.reload');
    await this.espera('!!window.bobo');
    await pausa(100);
  }

  /** Espera a que se cumpla algo. Vale también una promesa: se mira lo que devuelve, no que exista. */
  async espera(js: string, ms = 15000): Promise<void> {
    const fin = Date.now() + ms;
    while (Date.now() < fin) {
      // Mientras la página se recarga, preguntar puede fallar.
      if (await this.evalua<boolean>(`(async () => !!(await (${js})))()`).catch(() => false)) return;
      await pausa(25);
    }
    throw new Error(`Se acabó el tiempo esperando: ${js}`);
  }

  async toca(x: number, y: number, dura = 40): Promise<void> {
    // Sin esperar respuesta entre medias: si el ordenador va cargado, el toque se haría eterno y
    // contaría como mantener el dedo.
    const baja = this.manda('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await pausa(dura);
    await Promise.all([baja, this.manda('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })]);
  }

  /** Desliza el dedo en un sentido: 0 derecha, 1 abajo, 2 izquierda, 3 arriba. */
  async desliza(dir: number, x = this.aparato.w / 2, y = this.aparato.h * 0.35): Promise<void> {
    const [dx, dy] = [[1, 0], [0, 1], [-1, 0], [0, -1]][dir]!;
    await Promise.all([
      this.manda('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }),
      ...[14, 32].map((d) => this.manda('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx! * d, y: y + dy! * d }] })),
      this.manda('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }),
    ]);
  }

  /**
   * Arrastra el dedo por esos puntos tardando ese rato, lo deja quieto otro rato y lo levanta.
   * Es como se mueve un dedo de verdad: a trompicones y sin soltarse justo al llegar.
   */
  async arrastra(puntos: readonly (readonly [number, number])[], ms: number, quieto = 0): Promise<void> {
    const mueve = (type: string, touchPoints: object[]) => this.manda('Input.dispatchTouchEvent', { type, touchPoints });
    const punto = ([x, y]: readonly [number, number]) => [{ x, y }];
    const envios = [mueve('touchStart', punto(puntos[0]!))];
    const trozos = 12;
    for (let i = 1; i < puntos.length; i++) {
      const [a, b] = [puntos[i - 1]!, puntos[i]!];
      for (let k = 1; k <= trozos; k++) {
        await pausa(ms / trozos / (puntos.length - 1));
        envios.push(mueve('touchMove', punto([a[0] + ((b[0] - a[0]) * k) / trozos, a[1] + ((b[1] - a[1]) * k) / trozos])));
      }
    }
    await pausa(quieto);
    await Promise.all([...envios, mueve('touchEnd', [])]);
  }

  /** Un toque con dos dedos a la vez. */
  async dosDedos(dura = 70): Promise<void> {
    const [x, y] = [this.aparato.w / 2, this.aparato.h * 0.3];
    const uno = { x: x - 40, y, id: 0 };
    const dos = { x: x + 40, y: y + 15, id: 1 };
    const envios = [
      this.manda('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [uno] }),
      this.manda('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [uno, dos] }),
    ];
    await pausa(dura);
    envios.push(this.manda('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [uno] }), this.manda('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }));
    await Promise.all(envios);
  }

  /** Toca el centro de un botón por su nombre. */
  async pulsa(id: string, dura = 40): Promise<void> {
    await this.espera(`bobo.ui.boton(${JSON.stringify(id)}) && !bobo.proxima`);
    const [x, y] = await this.evalua<[number, number]>(`(() => { const b = bobo.ui.boton(${JSON.stringify(id)}); const k = bobo.pantalla.zoom / devicePixelRatio; return [(b.x + b.w / 2) * k, (b.y + b.h / 2) * k]; })()`);
    await this.toca(x, y, dura);
    await pausa(60);
  }

  /** Espera a que termine el fundido y se haya dibujado la pantalla nueva. */
  async asienta(escena?: string): Promise<void> {
    await this.espera(`!bobo.proxima${escena ? ` && bobo.escena.constructor.name.replace(/^_/, '') === '${escena}'` : ''}`);
    await pausa(260);
  }

  async foto(archivo: string): Promise<void> {
    const { data } = await this.manda<{ data: string }>('Page.captureScreenshot', { format: 'png' });
    writeFileSync(archivo, Buffer.from(data, 'base64'));
  }
}
