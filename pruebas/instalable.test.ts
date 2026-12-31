// La versión web, servida desde una subcarpeta como en GitHub Pages: tiene que poder instalarse,
// funcionar sin conexión y actualizarse sola.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { construyeWeb } from '../herramientas/construir.ts';
import { Navegador, chrome, pausa } from '../herramientas/navegador.ts';

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json',
};

test('la web publicada en docs/ es la de este código', async () => {
  const carpeta = mkdtempSync(join(tmpdir(), 'bobo-web-'));
  try {
    await construyeWeb(pathToFileURL(`${carpeta}/`));
    for (const a of ['index.html', 'sw.js', 'manifest.webmanifest', 'icono-512.png']) {
      const publicado = readFileSync(new URL(`../docs/${a}`, import.meta.url));
      assert.ok(publicado.equals(readFileSync(join(carpeta, a))), `docs/${a} está anticuado: hay que ejecutar "npm run build"`);
    }
  } finally {
    rmSync(carpeta, { recursive: true, force: true });
  }
});

test('se instala, funciona sin conexión y se actualiza sola', { skip: chrome() ? false : 'no hay Chrome ni Edge' }, async () => {
  const carpeta = mkdtempSync(join(tmpdir(), 'bobo-web-'));
  await construyeWeb(pathToFileURL(`${carpeta}/`));
  const servidor = createServer((req, res) => {
    const ruta = new URL(req.url!, 'http://x').pathname;
    if (!ruta.startsWith('/bobo/')) { res.writeHead(404).end(); return; }
    const archivo = ruta.slice(6) || 'index.html';
    try {
      const datos = readFileSync(join(carpeta, archivo));
      // GitHub Pages deja que el navegador reutilice cada archivo durante diez minutos.
      res.writeHead(200, { 'content-type': TIPOS[extname(archivo)] ?? '', 'cache-control': 'max-age=600' }).end(datos);
    } catch { res.writeHead(404).end(); }
  });
  const escucha = (puerto: number) => new Promise<void>((r) => { servidor.listen(puerto, '127.0.0.1', r); });
  const calla = () => new Promise((r) => { servidor.close(r); servidor.closeAllConnections(); });
  await escucha(0);
  const { port } = servidor.address() as AddressInfo;

  const n = await Navegador.abre();
  try {
    const p = await n.pagina(`http://127.0.0.1:${port}/bobo/`, { w: 412, h: 915, dpr: 1 });
    await p.espera('navigator.serviceWorker.controller');

    const m = await p.manda<{ errors: unknown[]; data: string }>('Page.getAppManifest');
    assert.deepEqual(m.errors, []);
    const i = await p.manda<{ installabilityErrors: { errorId: string }[] }>('Page.getInstallabilityErrors');
    assert.deepEqual(i.installabilityErrors.map((e) => e.errorId), []);

    // Sin servidor: como en el coche, sin cobertura.
    await calla();
    await p.recarga();
    assert.equal(await p.evalua('document.title'), 'Bobo eres tú');
    await p.toca(200, 400);
    await p.asienta('Editor');

    // Vuelve la conexión y hay una versión nueva. Con alguien ya jugando, no se le interrumpe.
    const publica = (titulo: string) => {
      const index = join(carpeta, 'index.html');
      writeFileSync(index, readFileSync(index, 'utf8').replace(/<title>.*?<\/title>/, `<title>${titulo}</title>`));
      const sw = join(carpeta, 'sw.js');
      writeFileSync(sw, readFileSync(sw, 'utf8').replace(/'bobo-.*?'/, `'bobo-${titulo.replace(' ', '')}'`));
    };
    publica('Bobo 2');
    await escucha(port);
    await p.evalua('navigator.serviceWorker.getRegistration().then((r) => r.update()).then(() => 1)');
    await p.espera(`caches.keys().then((k) => k.join() === 'bobo-Bobo2')`);
    await pausa(300);
    assert.equal(await p.evalua('document.title'), 'Bobo eres tú', 'no se recarga en mitad de una partida');
    // Al abrirlo otra vez, ya está.
    await p.recarga();
    assert.equal(await p.evalua('document.title'), 'Bobo 2');

    // Y si la siguiente llega en la portada, se cambia sola, una sola vez.
    publica('Bobo 3');
    await p.evalua('navigator.serviceWorker.getRegistration().then((r) => r.update()).then(() => 1)');
    await p.espera(`document.title === 'Bobo 3' && window.bobo`);
    await p.evalua('window.misma = true');
    await pausa(700);
    assert.equal(await p.evalua('window.misma'), true, 'no se queda recargando sin parar');
    assert.deepEqual(p.errores.filter((e) => !/ERR_CONNECTION|Failed to load resource/.test(e)), []);
  } finally {
    await n.cierra();
    await calla().catch(() => {});
    rmSync(carpeta, { recursive: true, force: true });
  }
});
