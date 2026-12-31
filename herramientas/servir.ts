// Servidor para probar mientras se programa: reconstruye el juego cada vez que se recarga la página.
// Desde el móvil, en la misma wifi, abre la dirección que aparece.
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { pagina } from './construir.ts';

const puerto = Number(process.argv[2] ?? 8048);
createServer(async (req, res) => {
  if (req.url !== '/' && !req.url?.startsWith('/?')) { res.writeHead(404).end(); return; }
  try {
    const html = await pagina(false);
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(html);
  } catch (e) {
    res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' }).end(String(e));
  }
}).listen(puerto, () => {
  console.log(`En este ordenador:  http://localhost:${puerto}/`);
  for (const red of Object.values(networkInterfaces()).flat()) {
    if (red?.family === 'IPv4' && !red.internal) console.log(`Desde el móvil:     http://${red.address}:${puerto}/`);
  }
});
