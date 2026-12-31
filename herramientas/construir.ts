// Construye el juego:
//   docs/            la web, tal y como la publica GitHub Pages: se puede instalar y funciona sin conexión
//   dist/bobo.html   todo el juego en un solo archivo: se abre con doble clic
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { COSA_DIBUJO } from '../src/pantalla/fichas.ts';
import { Lienzo } from '../src/pantalla/lienzo.ts';
import { creaPng } from './png.ts';

const raiz = new URL('../', import.meta.url);
const lee = (r: string) => readFileSync(new URL(r, raiz), 'utf8');

// Vale para WebViews de Android de hace unos cuantos años.
const TARGET = 'chrome80';

async function junta(entrada: string, define: Record<string, string>, minify: boolean): Promise<string> {
  const r = await build({
    entryPoints: [fileURLToPath(new URL(entrada, raiz))],
    bundle: true, write: false, format: 'iife', target: TARGET, charset: 'utf8', legalComments: 'none', minify, define,
  });
  return r.outputFiles[0]!.text;
}

const BUSQUEDA = `<meta name="claude:search" content="Juego de puzles en español para niños, al estilo de Baba Is You y con aspecto de ZX Spectrum. Se empujan palabras como MURO ES DURO para formar o romper reglas y llevar a Bobo hasta la meta. Tiene una escuela de doce lecciones y niveles infinitos generados en cinco dificultades, con pistas y varios jugadores. Se maneja con flechas en pantalla, deslizando el dedo o con el teclado.">`;
const INSTALABLE = `<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" href="icono-192.png">
<link rel="apple-touch-icon" href="icono-192.png">`;

/** El HTML completo, con todo el código dentro. */
export async function pagina(instalable: boolean): Promise<string> {
  const obrero = await junta('src/app/obrero.ts', {}, true);
  const codigo = await junta('src/app/main.ts', { __OBRERO__: JSON.stringify(obrero) }, false);
  if (/<\/script/i.test(codigo)) throw new Error('El código no puede contener </script');
  return lee('web/plantilla.html')
    .replace('<!--BUSQUEDA-->\n', () => (instalable ? '' : `${BUSQUEDA}\n`))
    .replace('<!--INSTALABLE-->\n', () => (instalable ? `${INSTALABLE}\n` : ''))
    .replace('/*CODIGO*/', () => codigo.trim());
}

/** El icono: Bobo sobre negro con la franja de colores en la esquina. */
export function dibujaIcono(lado: number, recortable: boolean): Buffer {
  const l = new Lienzo(32, 32);
  l.borra(0);
  [10, 14, 12, 13].forEach((color, i) => {
    for (let j = 0; j < 14; j++) l.caja(18 + i * 4 + (13 - j), 18 + j, 4, 1, color);
  });
  const bobo = COSA_DIBUJO[0]![0]!;
  if (recortable) l.dibuja(bobo, 8, 8);
  else {
    const grande = new Lienzo(32, 32);
    grande.px.set(l.px);
    // Un píxel y medio de zoom no existe: se dibuja a 24 sobre un lienzo mayor.
    const g = new Lienzo(64, 64);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) g.punto(x, y, grande.px[(y >> 1) * 32 + (x >> 1)]!);
    g.dibujaGrande(bobo, 8, 7, 3);
    return creaPng(g, Math.floor(lado / 64));
  }
  return creaPng(l, Math.floor(lado / 32));
}

/** Escribe en esa carpeta la versión instalable. */
export async function construyeWeb(web: URL): Promise<void> {
  mkdirSync(web, { recursive: true });
  const html = await pagina(true);
  writeFileSync(new URL('index.html', web), html);
  writeFileSync(new URL('icono-192.png', web), dibujaIcono(192, false));
  writeFileSync(new URL('icono-512.png', web), dibujaIcono(512, false));
  writeFileSync(new URL('icono-recortable.png', web), dibujaIcono(512, true));
  writeFileSync(new URL('manifest.webmanifest', web), JSON.stringify({
    name: 'Bobo eres tú', short_name: 'Bobo', description: 'Puzles infinitos de empujar palabras.', lang: 'es',
    id: './', start_url: './', scope: './', display: 'fullscreen', orientation: 'any', background_color: '#000000', theme_color: '#000000',
    categories: ['games', 'education', 'kids'],
    icons: [
      { src: 'icono-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icono-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'icono-recortable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }, null, 2));
  // Cualquier cambio en el juego cambia la versión, y con ella se renueva lo guardado en los móviles.
  const version = createHash('sha256').update(html).digest('hex').slice(0, 12);
  writeFileSync(new URL('sw.js', web), lee('web/sw.js').replace('VERSION', version));
  writeFileSync(new URL('.nojekyll', web), ''); // que GitHub sirva los archivos tal cual
}

if (import.meta.main) {
  const inicio = performance.now();
  await construyeWeb(new URL('docs/', raiz));
  const suelta = await pagina(false);
  mkdirSync(new URL('dist/', raiz), { recursive: true });
  writeFileSync(new URL('dist/bobo.html', raiz), suelta);
  console.log(`docs/ y dist/bobo.html (${Math.round(suelta.length / 1024)} KB) en ${Math.round(performance.now() - inicio)} ms`);
}
