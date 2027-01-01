// Construye dist/bobo.apk sin Android Studio ni el SDK de Google: npm run apk
//
// Usa piezas sueltas de código abierto. La primera vez las descarga (unos 260 MB) en .herramientas/,
// o en la carpeta que diga la variable BOBO_HERRAMIENTAS. Cada una se comprueba con su suma SHA-256.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync, inflateRawSync } from 'node:zlib';
import { COSA_DIBUJO } from '../src/pantalla/fichas.ts';
import { Lienzo } from '../src/pantalla/lienzo.ts';
import { dibujaIcono, pagina } from './construir.ts';
import { creaPng } from './png.ts';

const VERSION = '2.1';
/** Hay que subirlo en cada APK nuevo para que el móvil lo acepte como actualización. */
const NUMERO = 3;

if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('Este script está hecho para Windows de 64 bits');

const raiz = fileURLToPath(new URL('../', import.meta.url));
const cajon = process.env['BOBO_HERRAMIENTAS'] ?? join(raiz, '.herramientas');
const obra = join(cajon, 'obra');
const CENTRAL = 'https://repo1.maven.org/maven2';
const GOOGLE = 'https://dl.google.com/dl/android/maven2';

const PIEZAS = {
  android: [`${CENTRAL}/org/robolectric/android-all/15-robolectric-14663667-2/android-all-15-robolectric-14663667-2.jar`, '34ffc4b2ab328bb255d5e4752a20d50f815a739dbe4340b6819057b2f56cc132'],
  r8: [`${GOOGLE}/com/android/tools/r8/9.6.3/r8-9.6.3.jar`, '1b6a1ae2e088c7821256c71e1e5df7b0d0b1e4ed397bede779bfe116754895ac'],
  aapt2: [`${GOOGLE}/com/android/tools/build/aapt2/9.5.3-16666295/aapt2-9.5.3-16666295-windows.jar`, '0cca28660dd8f8ac75c28023c14e929392e6d094ddac1564945d6ceca8fc6df8'],
  apksig: [`${GOOGLE}/com/android/tools/build/apksig/9.5.3/apksig-9.5.3.jar`, '7ae2e5980c77d853e3513074ee7c822bbdcdcde1668889d17faa7fe8bc8aa821'],
  ecj: [`${CENTRAL}/org/eclipse/jdt/ecj/3.47.0/ecj-3.47.0.jar`, '3f3b20eb897228435ed74d7f15de7a2ca637af3156a46e1000a61230bde70562'],
  jre: ['https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.13.1%2B2/OpenJDK21U-jre_x64_windows_hotspot_21.0.13.1_2.zip', 'e15ee1e54a5a3b38027a09cedfa87bc3348d7dd3ce50866dd3d9671d7fffc6c1'],
} as const;

const archivoDe = (p: keyof typeof PIEZAS): string => (p === 'jre' ? join(cajon, 'jre.zip') : join(cajon, PIEZAS[p][0].split('/').pop()!));

async function suma(archivo: string): Promise<string> {
  const h = createHash('sha256');
  for await (const trozo of createReadStream(archivo)) h.update(trozo as Buffer);
  return h.digest('hex');
}

async function consigue(p: keyof typeof PIEZAS): Promise<string> {
  const [url, esperada] = PIEZAS[p];
  const archivo = archivoDe(p);
  if (!existsSync(archivo)) {
    console.log(`Descargando ${archivo.split(sep).pop()}...`);
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    writeFileSync(`${archivo}.parte`, Buffer.from(await r.arrayBuffer()));
    renameSync(`${archivo}.parte`, archivo);
  }
  if (await suma(archivo) !== esperada) throw new Error(`${archivo} no es el archivo que debería ser. Bórralo y vuelve a probar.`);
  return archivo;
}

const lanza = (exe: string, ...args: string[]): string => execFileSync(exe, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
const TAR = 'C:/Windows/System32/tar.exe'; // también sabe abrir los .zip

function abre(zip: string, carpeta: string): void {
  if (existsSync(carpeta)) return;
  mkdirSync(`${carpeta}.parte`, { recursive: true });
  lanza(TAR, '-xf', zip, '-C', `${carpeta}.parte`);
  renameSync(`${carpeta}.parte`, carpeta);
}

const todosLosDe = (dir: string): string[] => readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name)).sort();

/** Un ZIP mínimo. Lo que va sin comprimir se coloca en múltiplos de cuatro, como exige Android. */
function creaZip(archivos: { nombre: string; datos: Buffer; comprime: boolean }[]): Buffer {
  const trozos: Buffer[] = [];
  const indice: Buffer[] = [];
  let pos = 0;
  for (const { nombre, datos, comprime } of archivos) {
    const n = Buffer.from(nombre, 'utf8');
    const cuerpo = comprime ? deflateRawSync(datos, { level: 9 }) : datos;
    const relleno = comprime ? 0 : (4 - ((pos + 30 + n.length) % 4)) % 4;
    const comun = Buffer.alloc(26);
    comun.writeUInt16LE(20, 0);
    comun.writeUInt16LE(0x0800, 2); // nombres en UTF-8
    comun.writeUInt16LE(comprime ? 8 : 0, 4);
    comun.writeUInt32LE(0x5a210000, 6); // una fecha fija: el mismo código da el mismo archivo
    comun.writeUInt32LE(crc32(datos), 10);
    comun.writeUInt32LE(cuerpo.length, 14);
    comun.writeUInt32LE(datos.length, 18);
    comun.writeUInt16LE(n.length, 22);
    const local = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), comun, n, Buffer.alloc(relleno)]);
    local.writeUInt16LE(relleno, 28);
    const central = Buffer.concat([Buffer.from('PK\x01\x02\x14\x00', 'latin1'), comun, Buffer.alloc(14), n]);
    central.writeUInt32LE(pos, 42);
    trozos.push(local, cuerpo);
    indice.push(central);
    pos += local.length + cuerpo.length;
  }
  const dir = Buffer.concat(indice);
  const fin = Buffer.alloc(22);
  fin.write('PK\x05\x06', 'latin1');
  fin.writeUInt16LE(archivos.length, 8);
  fin.writeUInt16LE(archivos.length, 10);
  fin.writeUInt32LE(dir.length, 12);
  fin.writeUInt32LE(pos, 16);
  return Buffer.concat([...trozos, dir, fin]);
}

/** Lee los archivos que hay dentro de un ZIP. */
function leeZip(z: Buffer): { nombre: string; datos: Buffer }[] {
  const fin = z.lastIndexOf('PK\x05\x06', z.length, 'latin1');
  const lista: { nombre: string; datos: Buffer }[] = [];
  let p = z.readUInt32LE(fin + 16);
  for (let i = z.readUInt16LE(fin + 10); i > 0; i--) {
    const metodo = z.readUInt16LE(p + 10);
    const largo = z.readUInt32LE(p + 20);
    const [n, extra, nota] = [z.readUInt16LE(p + 28), z.readUInt16LE(p + 30), z.readUInt16LE(p + 32)];
    const local = z.readUInt32LE(p + 42);
    const desde = local + 30 + z.readUInt16LE(local + 26) + z.readUInt16LE(local + 28);
    const cuerpo = z.subarray(desde, desde + largo);
    lista.push({ nombre: z.toString('utf8', p + 46, p + 46 + n), datos: metodo === 8 ? inflateRawSync(cuerpo) : Buffer.from(cuerpo) });
    p += 46 + n + extra + nota;
  }
  return lista;
}

/** La capa de delante del icono: el lanzador recorta los bordes, así que Bobo va en el centro. */
function iconoAdaptable(): Buffer {
  // De 108 puntos, el lanzador puede enseñar solo un círculo de 72 en el centro.
  const l = new Lienzo(108, 108);
  l.borra(0);
  [10, 14, 12, 13].forEach((color, i) => {
    for (let y = 0; y < 108; y++) l.caja(Math.round(43 + i * 6 + (108 - y) * 0.5), y, 6, 1, color);
  });
  const bobo = COSA_DIBUJO[0]![0]!;
  for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 3], [2, 2], [-2, 2], [2, -2], [-2, -2]] as const) {
    l.dibujaGrande({ ...bobo, px: bobo.px.map((c) => (c === 255 ? 255 : 0)) }, 26 + dx, 29 + dy, 3);
  }
  // La cara por dentro es negra, no transparente: que no se vea la franja a través de los ojos.
  l.caja(29, 41, 42, 30, 0);
  l.dibujaGrande(bobo, 26, 29, 3);
  return creaPng(l, 4);
}

const inicio = performance.now();
mkdirSync(cajon, { recursive: true });
const piezas = Object.fromEntries(await Promise.all((Object.keys(PIEZAS) as (keyof typeof PIEZAS)[]).map(async (p) => [p, await consigue(p)]))) as Record<keyof typeof PIEZAS, string>;
abre(piezas.jre, join(cajon, 'jre'));
abre(piezas.aapt2, join(cajon, 'aapt2'));
const jre = join(cajon, 'jre', readdirSync(join(cajon, 'jre'))[0]!, 'bin');
const java = join(jre, 'java.exe');
const aapt2 = join(cajon, 'aapt2', 'aapt2.exe');

rmSync(obra, { recursive: true, force: true });
for (const d of ['clases', 'dex', 'res', 'firma', 'res/mipmap-xxxhdpi', 'textos']) mkdirSync(join(obra, d), { recursive: true });

// 1. El código de Android: de Java a dex.
lanza(java, '-jar', piezas.ecj, '-source', '1.8', '-target', '1.8', '-cp', piezas.android, '-nowarn', '-d', join(obra, 'clases'), join(raiz, 'android', 'java'));
lanza(java, '-cp', piezas.r8, 'com.android.tools.r8.D8', '--release', '--min-api', '24', '--lib', piezas.android, '--lib', dirname(jre),
  '--output', join(obra, 'dex'), ...todosLosDe(join(obra, 'clases')));

// 2. Los recursos: el nombre, los iconos y el manifiesto.
writeFileSync(join(obra, 'res/mipmap-xxxhdpi/icono.png'), dibujaIcono(192, false));
writeFileSync(join(obra, 'res/mipmap-xxxhdpi/icono_frente.png'), iconoAdaptable());
lanza(aapt2, 'compile', '--dir', join(raiz, 'android', 'res'), '-o', join(obra, 'textos.zip'));
lanza(aapt2, 'compile', '--dir', join(obra, 'res'), '-o', join(obra, 'iconos.zip'));
const base = join(obra, 'base.apk');
lanza(aapt2, 'link', '-o', base, '-I', piezas.android, '--manifest', join(raiz, 'android', 'AndroidManifest.xml'),
  '--min-sdk-version', '24', '--target-sdk-version', '35', '--version-code', String(NUMERO), '--version-name', VERSION,
  join(obra, 'textos.zip'), join(obra, 'iconos.zip'));

// 3. Se junta todo.
const contenido = leeZip(readFileSync(base)).map((a) => ({ ...a, comprime: !/\.(arsc|png)$/.test(a.nombre) }));
contenido.push({ nombre: 'classes.dex', datos: readFileSync(join(obra, 'dex', 'classes.dex')), comprime: true });
contenido.push({ nombre: 'assets/index.html', datos: Buffer.from(await pagina(false), 'utf8'), comprime: true });
const sinFirmar = join(obra, 'sin-firmar.apk');
writeFileSync(sinFirmar, creaZip(contenido));

// 4. Se firma. La clave se crea la primera vez y hay que conservarla: sin ella, el móvil no aceptará
//    versiones nuevas encima de esta, y habría que desinstalar y perder las estrellas.
const almacen = join(raiz, 'android', 'bobo.keystore');
const CLAVE = 'bobo-eres-tu';
if (!existsSync(almacen)) {
  lanza(join(jre, 'keytool.exe'), '-genkeypair', '-keystore', almacen, '-storetype', 'PKCS12', '-storepass', CLAVE, '-keypass', CLAVE,
    '-alias', 'bobo', '-keyalg', 'RSA', '-keysize', '2048', '-validity', '12000', '-dname', 'CN=Bobo eres tu');
  console.log('Creada la clave android/bobo.keystore. ¡Guárdala!');
}
lanza(java, '-jar', piezas.ecj, '-source', '1.8', '-target', '1.8', '-nowarn', '-cp', piezas.apksig, '-d', join(obra, 'firma'), join(raiz, 'android', 'firma', 'Firma.java'));
mkdirSync(join(raiz, 'dist'), { recursive: true });
const final = join(raiz, 'dist', 'bobo.apk');
console.log(lanza(java, '-cp', `${piezas.apksig};${join(obra, 'firma')}`, 'Firma', sinFirmar, final, almacen, CLAVE, 'bobo').trim());

console.log(lanza(aapt2, 'dump', 'badging', final).split('\n').filter((l) => /^(package|application-label:|launchable|sdkVersion|targetSdk|uses-permission)/.test(l)).join('\n'));
rmSync(obra, { recursive: true, force: true });
console.log(`dist/bobo.apk, ${Math.round(statSync(final).size / 1024)} KB, en ${((performance.now() - inicio) / 1000).toFixed(0)} s`);
