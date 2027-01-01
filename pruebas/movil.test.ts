// Juega de verdad en un Chrome que se hace pasar por un móvil, a base de toques.
// Si no hay Chrome ni Edge en el ordenador, estas pruebas se saltan.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Navegador, chrome, pausa, type Aparato, type Pagina } from '../herramientas/navegador.ts';
import { pagina } from '../herramientas/construir.ts';
import { NUM_LECCIONES } from '../src/juego/escuela.ts';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

// Con pocos píxeles, para que varios navegadores a la vez no ahoguen el ordenador.
const MOVIL: Aparato = { w: 412, h: 915, dpr: 1 };
const TUMBADO: Aparato = { w: 915, h: 412, dpr: 1 };

const saltar = chrome() ? false : 'no hay Chrome ni Edge';
let servidor: Server;
let url = '';

before(async () => {
  const html = await pagina(false);
  servidor = createServer((_, res) => res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html));
  await new Promise<void>((r) => { servidor.listen(0, '127.0.0.1', r); });
  url = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/`;
});
after(() => { servidor.close(); servidor.closeAllConnections(); });

const HERMANOS = {
  version: 2, actual: 0, sonido: true, vibra: true, teclas: true, partida: null,
  jugadores: [
    { nombre: 'LEO', color: 14, hechos: {}, ultimo: {}, vistas: [0, 1, 2, 3, 4, 5, 6, 7, 81], antiguas: 0 },
    { nombre: 'EVA', color: 13, hechos: {}, ultimo: {}, vistas: [], antiguas: 0 },
  ],
};

async function conMovil(aparato: Aparato, juega: (p: Pagina) => Promise<void>, datos: object | null = HERMANOS): Promise<void> {
  const n = await Navegador.abre();
  try {
    const p = await n.pagina(url, aparato);
    if (datos) {
      await p.evalua(`localStorage.setItem('bobo-eres-tu', ${JSON.stringify(JSON.stringify(datos))})`);
      await p.recarga();
    }
    await p.toca(aparato.w / 2, aparato.h / 2);
    await pausa(120);
    await p.toca(aparato.w / 2, aparato.h / 2); // un segundo toque salta la carga de la cinta
    await juega(p);
    assert.deepEqual(p.errores, []);
  } finally {
    await n.cierra();
  }
}

/** Resuelve el nivel que haya en pantalla deslizando el dedo o pulsando las flechas. */
async function resuelve(p: Pagina, conTeclas: boolean): Promise<void> {
  await p.espera('bobo.escena.lista', 40000);
  const pasos = await p.evalua<number[]>(`bobo.fabrica.pista(bobo.escena.nivel, bobo.escena.partida.estado(), []).then((r) => r.pasos)`);
  for (const [i, d] of pasos.entries()) {
    if (conTeclas) await p.pulsa(['derecha', 'abajo', 'izquierda', 'arriba'][d]!, 20);
    else await p.desliza(d);
    await p.espera(`bobo.escena.partida.pasos === ${i + 1}`);
  }
  await p.espera(`bobo.escena.cuadro === 'ganado'`);
  const celebra = await p.evalua<number>('bobo.escena.cuadroDesde - bobo.escena.ganadoEn');
  assert.ok(celebra >= 1100, `el cartel tapa la fiesta: sale a los ${Math.round(celebra)} ms`);
}

describe('en un móvil', { concurrency: 4, skip: saltar }, () => {
  test('un jugador nuevo escribe su nombre y termina toda la escuela', () => conMovil(MOVIL, async (p) => {
    await p.asienta('Editor');
    for (const c of 'LUCI') await p.pulsa(`k${c}`);
    await p.pulsa('tilde');
    for (const c of 'AÑ') await p.pulsa(`k${c}`);
    await p.pulsa('borrar');
    await p.pulsa('c11');
    await p.pulsa('listo');
    await p.asienta('Menu');
    await p.pulsa('m-1');
    for (let n = 1; n <= NUM_LECCIONES; n++) {
      await p.asienta('Juego');
      assert.equal(await p.evalua('bobo.escena.numero'), n);
      await resuelve(p, n % 2 === 0);
      await p.pulsa('siguiente');
    }
    await p.asienta('Menu');
    const j = await p.evalua<{ nombre: string; color: number; hechos: Record<string, object> }>(`JSON.parse(localStorage.getItem('bobo-eres-tu')).jugadores[0]`);
    assert.equal(j.nombre, 'LUCÍA');
    assert.equal(j.color, 11);
    assert.equal(Object.keys(j.hechos['-1']!).length, NUM_LECCIONES);
  }, null));

  test('cada hermano lleva su cuenta, y la partida a medias se recuerda', () => conMovil(MOVIL, async (p) => {
    await p.asienta('Jugadores');
    await p.pulsa('j0');
    await p.asienta('Menu');
    await p.pulsa('m0');
    await p.asienta('Juego');
    await resuelve(p, true);
    await p.pulsa('siguiente');
    await p.asienta('Juego');
    await p.espera('bobo.escena.lista');
    // Da unos pasos y "cierra" el juego a medias.
    for (const d of [0, 1, 2, 3, 0]) { await p.desliza(d); await pausa(140); }
    const rastro = await p.evalua<string>('bobo.escena.partida.rastro');
    assert.ok(rastro.length > 0);
    await p.recarga();
    await p.toca(200, 400); await pausa(120); await p.toca(200, 400);
    await p.asienta('Jugadores');
    await p.pulsa('j0');
    await p.asienta('Menu');
    await p.pulsa('m0');
    await p.asienta('Juego');
    await p.espera('bobo.escena.lista');
    assert.equal(await p.evalua('bobo.escena.numero'), 2);
    assert.equal(await p.evalua('bobo.escena.partida.rastro'), rastro);
    // El otro hermano sigue a cero.
    const j = await p.evalua<{ hechos: Record<string, object> }[]>(`JSON.parse(localStorage.getItem('bobo-eres-tu')).jugadores`);
    assert.equal(Object.keys(j[0]!.hechos['0']!).length, 1);
    assert.deepEqual(j[1]!.hechos, {});
  }));

  test('con el dedo: un gesto es un paso, mantenerlo es andar, y dos dedos deshacen', () => conMovil(MOVIL, async (p) => {
    await p.asienta('Jugadores');
    await p.pulsa('j0');
    await p.asienta('Menu');
    await p.pulsa('m-1');
    await p.asienta('Juego');
    await p.espera('bobo.escena.lista');
    const pasos = () => p.evalua<number>('bobo.escena.partida.pasos');
    const rastro = () => p.evalua<string>('bobo.escena.partida.rastro');
    const [x, y] = [90, 320];

    // Por largo que sea el gesto, y se haga deprisa o despacio, es un solo paso.
    await p.arrastra([[x, y + 60], [x + 9, y - 170]], 90);
    await pausa(500);
    assert.equal(await rastro(), '3');
    await p.arrastra([[x, y], [x + 230, y - 15]], 900);
    await pausa(500);
    assert.equal(await rastro(), '30');
    // Tampoco cuenta el quiebro que hace el dedo al final.
    await p.arrastra([[x + 200, y], [x + 60, y], [x + 60, y + 45]], 200);
    await pausa(500);
    assert.equal(await rastro(), '302');

    // Dos dedos: se deshace un paso, y solo uno. No se toma por un toque ni por un gesto.
    await p.dosDedos();
    await pausa(400);
    assert.equal(await rastro(), '30');
    assert.equal(await p.evalua('bobo.escena.mensaje'), null);

    // Si al final del gesto el dedo se queda, se sigue andando hasta soltarlo.
    await p.arrastra([[x, y], [x + 60, y]], 80, 900);
    await pausa(300);
    const andado = await pasos();
    assert.ok(andado >= 5, `solo ha dado ${andado - 2} pasos`);
    assert.match(await rastro(), /^30+$/);
    await pausa(500);
    assert.equal(await pasos(), andado, 'al soltar se para');

    // Un dedo puesto sin moverlo deshace un paso, y solo uno aunque se quede ahí.
    await p.toca(x + 60, y, 1400);
    await pausa(300);
    const quedan = andado - 1;
    assert.equal(await pasos(), quedan);
    // Junto al borde, donde se sujeta el móvil, no hace nada.
    await p.toca(8, y, 900);
    await pausa(300);
    assert.equal(await pasos(), quedan);
    // Y con un pulgar apoyado se puede seguir jugando con la otra mano.
    const apoyado = { x: 10, y: y + 80, id: 5 };
    const manda = (type: string, touchPoints: object[]) => p.manda('Input.dispatchTouchEvent', { type, touchPoints });
    await manda('touchStart', [apoyado]);
    await pausa(700);
    // Seguidos y sin esperar respuesta, como en `desliza`: si no, con el ordenador cargado el dedo parecería quieto.
    await Promise.all([
      ...['touchStart', 'touchMove', 'touchMove'].map((tipo, k) => manda(tipo, [apoyado, { x: x + 100, y: y - 40 * k, id: 6 }])),
      // Chrome levanta los dedos que se le nombran: el que se ha deslizado, y no el pulgar.
      manda('touchEnd', [{ x: x + 100, y: y - 80, id: 6 }]),
    ]);
    await pausa(500);
    assert.equal(await pasos(), quedan + 1);
    assert.equal((await rastro()).at(-1), '3');
    await manda('touchEnd', []);
    await pausa(300);
    assert.equal(await pasos(), quedan + 1);

    // Y un toque normal sigue explicando lo que hay.
    const [bx, by] = await p.evalua<[number, number]>('(() => { const z = bobo.escena.zonaTablero, k = bobo.pantalla.zoom / devicePixelRatio; return [(z.x + z.celda / 2) * k, (z.y + z.celda / 2) * k]; })()');
    await p.toca(bx, by);
    await p.espera(`bobo.escena.mensaje?.texto.includes('BOBO')`);
    assert.equal(await pasos(), quedan + 1);
  }));

  test('quien viene de la primera versión se entera del cambio y conserva sus estrellas', () => conMovil(MOVIL, async (p) => {
    await p.asienta('Menu'); // con un solo jugador no hay que elegir
    await p.pulsa('vamos');
    await pausa(150);
    assert.equal(await p.evalua(`!!bobo.ui.boton('vamos')`), false);
    const { jugadores: [j] } = await p.evalua<{ jugadores: { antiguas: number; novedad?: boolean; hechos: object }[] }>(`JSON.parse(localStorage.getItem('bobo-eres-tu'))`);
    assert.deepEqual([j!.antiguas, j!.novedad, j!.hechos], [3, undefined, {}]);
    await p.pulsa('m0');
    await p.asienta('Juego');
    assert.equal(await p.evalua('bobo.escena.numero'), 1);
  }, { ...HERMANOS, version: 1, jugadores: [{ nombre: 'LEO', color: 14, hechos: { 1: { 1: 2, 2: 1 }, 4: { 1: 2 } }, ultimo: { 1: 3 }, vistas: [] }] }));

  test('tumbado: pista, deshacer, repetir, pausa, palabra nueva y atrás', () => conMovil(TUMBADO, async (p) => {
    await p.asienta('Jugadores');
    await p.pulsa('j1');
    await p.asienta('Menu');
    // Un nivel que tenga alguna palabra de las que hay que explicar.
    const numero = await p.evalua<number>(`(async () => { for (let n = 1; ; n++) if ((await bobo.fabrica.nivel(1, n)).tipo.some((t) => t >= 67 && t <= 70)) return n; })()`);
    await p.pulsa('n1');
    await p.asienta('Niveles');
    await p.pulsa(`v${numero}`);
    await p.asienta('Juego');
    await p.espera(`bobo.escena.cuadro === 'palabra'`);
    await p.pulsa('vale');
    await p.espera('bobo.escena.lista');
    // Las primeras pistas dan que pensar y son gratis; después ya se dice qué empujar.
    const ideas = await p.evalua<string[]>('bobo.escena.nivel.consejos');
    assert.ok(ideas.length > 0);
    for (const idea of ideas) {
      await p.pulsa('pista');
      await p.espera(`bobo.escena.mensaje?.texto.endsWith(${JSON.stringify(idea)})`);
    }
    assert.equal(await p.evalua('bobo.escena.partida.pistas'), 0);
    await p.pulsa('pista');
    await p.espera('bobo.escena.pista');
    assert.equal(await p.evalua('bobo.escena.partida.pistas'), 1);
    for (const d of [0, 1, 2, 3]) { await p.desliza(d); await pausa(150); }
    const pasos = await p.evalua<number>('bobo.escena.partida.pasos');
    assert.ok(pasos > 0);
    await p.pulsa('deshacer');
    assert.equal(await p.evalua('bobo.escena.partida.pasos'), pasos - 1);
    await p.pulsa('reiniciar');
    assert.equal(await p.evalua('bobo.escena.partida.pasos'), 0);
    await p.pulsa('menu');
    await p.pulsa('seguir');
    // El botón de atrás de Android: primero pausa, luego sigue.
    assert.equal(await p.evalua('boboAtras()'), true);
    assert.equal(await p.evalua('bobo.escena.cuadro'), 'pausa');
    await p.pulsa('salir');
    await p.asienta('Menu');
    assert.equal(await p.evalua('boboAtras()'), true);
    await p.asienta('Jugadores');
    assert.equal(await p.evalua('boboAtras()'), false, 'desde el principio ya se puede salir');
    // Girar el móvil a mitad no rompe nada.
    await p.gira(MOVIL);
    await p.pulsa('j0');
    await p.asienta('Menu');
  }));

  test('un nivel muy lejano se inventa en segundo plano y se puede ganar', () => conMovil(MOVIL, async (p) => {
    await p.asienta('Jugadores');
    await p.pulsa('j0');
    await p.asienta('Menu');
    await p.evalua('bobo.escena.app.ve(new bobo.escena.constructor(bobo))');
    await p.evalua(`(() => { const d = JSON.parse(localStorage.getItem('bobo-eres-tu')); d.jugadores[0].ultimo['2'] = 4321; localStorage.setItem('bobo-eres-tu', JSON.stringify(d)); })()`);
    await p.recarga();
    await p.toca(200, 400); await pausa(120); await p.toca(200, 400);
    await p.asienta('Jugadores');
    await p.pulsa('j0');
    await p.asienta('Menu');
    await p.pulsa('m2');
    await p.asienta('Juego');
    assert.equal(await p.evalua('bobo.escena.numero'), 4321);
    await resuelve(p, false);
  }));
});
