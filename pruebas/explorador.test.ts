// Todo lo que se dice de un nivel (que se puede ganar, qué ideas hacen falta) sale del mapa del explorador,
// que toma muchos atajos para ir deprisa. Aquí se compara con una búsqueda a lo bruto, paso a paso y con el
// tablero entero: tienen que llegar exactamente a los mismos sitios y por las mismas jugadas. (Lo de las
// jugadas importa: una jugada imposible entre dos tableros que sí existen no se nota contando tableros.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Azar } from '../src/juego/azar.ts';
import { esencia } from '../src/juego/esencia.ts';
import { Explorador, VICTORIA } from '../src/juego/explorador.ts';
import { B_TU, DIRS, MUERTO, Motor, S_GANA } from '../src/juego/motor.ts';
import { esPalabra, PROP } from '../src/juego/palabras.ts';
import { textoDeEstado } from '../src/juego/nivel.ts';
import { bocetoDeTexto, estadoDe, type Boceto } from '../src/juego/generador/boceto.ts';
import { Forja, Juez } from '../src/juego/generador/forja.ts';
import { TALLERES } from '../src/juego/generador/talleres.ts';

const TU_RARO = (1 << PROP.META) | (1 << PROP.HUNDE) | (1 << PROP.MALO) | (1 << PROP.CIERRA);

interface Mapa { nodos: number; jugadas: number; victorias: number }

/**
 * Cuántos tableros distintos hay, contando como uno los que solo se diferencian en un paseo de TÚ; entre
 * cuántas parejas de ellos se puede pasar, y desde cuántos se gana.
 */
function aLoBruto(b: Boceto, tope: number): Mapa | null {
  const inicial = estadoDe(b);
  const n = inicial.length / 2;
  const m = new Motor(b.ancho, b.alto, n);
  m.carga(inicial);
  const clave = (): string => {
    const l: number[] = [];
    for (let i = 0; i < n; i++) if (m.pos[i] !== MUERTO) l.push(m.tipo[i]! * 256 + m.pos[i]!);
    return l.sort((x, y) => x - y).join();
  };
  const nodo = (): string => {
    let tu = -1;
    let cuantos = 0;
    let inquieto = false;
    for (let i = 0; i < n; i++) {
      if (m.pos[i] === MUERTO) continue;
      const t = m.tipo[i]!;
      if (m.bits[t]! & B_TU) { tu = i; cuantos++; }
      if (!esPalabra(t) && m.transforma[t]! >= 0) inquieto = true;
    }
    if (cuantos !== 1 || inquieto || m.props[m.tipo[tu]!]! & TU_RARO) return clave();
    const aqui = m.pos[tu]!;
    m.pos[tu] = MUERTO;
    m.llenaRejilla();
    const zona = new Set([aqui]);
    if (!m.rejilla[aqui]) {
      for (const c of zona) for (const d of DIRS) { const v = m.vecino[d * m.celdas + c]!; if (v !== MUERTO && !m.rejilla[v]) zona.add(v); }
    }
    m.pos[tu] = Math.min(...zona);
    const k = clave();
    m.pos[tu] = aqui;
    return k;
  };
  const vistos = new Set([clave()]);
  const nodos = new Set([nodo()]);
  const jugadas = new Set<string>();
  const victorias = new Set<string>();
  const cola = [inicial];
  for (const e of cola) {
    m.carga(e);
    const desde = nodo();
    for (const d of DIRS) {
      m.carga(e);
      if (!m.paso(d)) continue;
      if (m.sucesos & S_GANA) { victorias.add(desde); continue; }
      if (!m.hayTu()) continue;
      const hasta = nodo();
      if (hasta !== desde) jugadas.add(`${desde}>${hasta}`);
      const k = clave();
      if (vistos.has(k)) continue;
      if (vistos.size >= tope) return null;
      vistos.add(k);
      cola.push(m.estado.slice());
      nodos.add(hasta);
    }
  }
  return { nodos: nodos.size, jugadas: jugadas.size, victorias: victorias.size };
}

const ex = new Explorador(9000);
function compara(b: Boceto, tope = 20000): boolean {
  const bruto = aLoBruto(b, tope);
  if (!bruto) return false;
  const e = esencia(b.ancho, b.alto, estadoDe(b));
  assert.ok(ex.explora(e.motor, e.estado));
  const mapa: Mapa = { nodos: 0, jugadas: 0, victorias: 0 };
  for (let x = 0; x < ex.nodos; x++) {
    if (ex.igual[x] !== x) continue;
    const hasta = new Set(ex.hasta.subarray(ex.primera[x], ex.primera[x + 1]));
    mapa.nodos++;
    if (hasta.delete(VICTORIA)) mapa.victorias++;
    hasta.delete(x);
    mapa.jugadas += hasta.size;
  }
  assert.equal(ex.gana, mapa.victorias > 0);
  assert.deepEqual(mapa, bruto, `\n${textoDeEstado(b.ancho, b.alto, estadoDe(b))}`);
  return true;
}

// Cada uno de estos se equivocó alguna vez.
const DIFICILES: Record<string, string> = {
  'una fila de palabras apoyada solo en el borde se puede empujar entera': `
    .    MURO ES   DURO .
    .    .    .    .    .
    bobo .    .    muro .
    BOBO ES   TÚ   .    .`,
  'intercambiar dos propiedades cambia las reglas': `
    ROCA ES   roca .    .
    MURO ES   TÚ   META .
    .    .    .    .    .
    bobo .    .    .    .
    .    .    muro .    .
    .    .    .    .    ES`,
  'la llave entra en la casilla de la puerta aunque haya una palabra encima': `
    MURO    ES      DURO    .       .
    LLAVE   .       LLAVE   BOBO    llave
    ES      .       muro    ES      .
    bobo    ABRE    .       TÚ      .
    .       muro    puerta  CIERRA  PUERTA
    ES      bandera META    .       ES
    BANDERA ES      .       .       .`,
  'dos transformaciones contrarias no paran nunca': `
    BOBO BOBO MURO ES   ROCA
    ES   .    ES   bobo ES
    TÚ   ROCA META .    .
    muro MURO .    .    .
    .    .    .    .    .`,
  'nada que no abra entra por una puerta cerrada, aunque ya haya estado dentro cuando estaba abierta': `
    BOBO    ROCA    bobo    PUERTA  .       .       .
    ES      PUERTA  ES      .       roca    ES      ES
    TÚ      .       roca    MURO    .       CIERRA  META
    .       .       puerta  muro    BANDERA muro    ABRE
    llave   ES      muro    .       MURO    ES      DURO`,
};
for (const [que, dibujo] of Object.entries(DIFICILES)) {
  test(`el mapa es exacto: ${que}`, () => { assert.ok(compara(bocetoDeTexto(dibujo), 200000)); });
}

test('el mapa es exacto en tableros que han evolucionado', () => {
  // Son mucho más retorcidos que los hechos al azar: aquí es donde aparecen los fallos.
  let comparados = 0;
  for (const [k, taller] of TALLERES.entries()) {
    const f = new Forja(new Azar(k, 5), taller, new Juez(700), 700);
    for (let i = 0; i < 700; i++) f.prueba();
    for (const j of f.joyas.slice(0, 14)) if (compara(j.b)) comparados++;
  }
  assert.ok(comparados > 150, `solo se han podido comparar ${comparados}`);
});
