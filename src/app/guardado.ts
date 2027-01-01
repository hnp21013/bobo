// Lo que se recuerda de un día para otro: jugadores, niveles superados y ajustes.

const CLAVE = 'bobo-eres-tu';

export interface Jugador {
  nombre: string;
  /** Color de su Bobo (9..15). */
  color: number;
  /** Por modo: niveles superados. 2 si fue sin ayuda, 1 si hubo que decirle qué empujar. */
  hechos: Record<string, Record<number, 1 | 2>>;
  /** Por modo: el último nivel que se abrió. */
  ultimo: Record<string, number>;
  /** Propiedades cuya explicación ya se ha visto. */
  vistas: number[];
  /** Estrellas ganadas en los niveles de la primera versión, que ya no existen. Siguen contando. */
  antiguas: number;
  /** Si aún hay que contarle qué ha cambiado desde la primera versión. */
  novedad?: boolean;
}

export interface Datos {
  version: 2;
  jugadores: Jugador[];
  actual: number;
  sonido: boolean;
  vibra: boolean;
  /** Mostrar las teclas en pantalla (deslizar el dedo funciona siempre). */
  teclas: boolean;
  /** Partida a medias, para seguir donde se dejó. */
  partida: PartidaAMedias | null;
}

export interface PartidaAMedias {
  jugador: number;
  modo: number;
  numero: number;
  rastro: string;
  /** De qué tablero es (ver `marcaDe`). Las guardadas antes de la versión 2.1 no lo dicen. */
  marca?: number;
}

export const COLORES_BOBO = [14, 13, 11, 12, 15, 10] as const;
export const MAX_JUGADORES = 4;
export const MAX_NOMBRE = 10;

export const jugadorNuevo = (nombre: string, color: number): Jugador => ({ nombre, color, hechos: {}, ultimo: {}, vistas: [], antiguas: 0 });

/** La escuela es el único modo que no cambió de la primera versión a la segunda. */
const ESCUELA = '-1';

/**
 * En la versión 2 todos los niveles son otros. Las estrellas de los antiguos se quedan como recuerdo, y
 * cada dificultad empieza otra vez desde el primero.
 */
function actualiza(j: Jugador): Jugador {
  const { [ESCUELA]: escuela, ...viejos } = j.hechos;
  const antiguas = Object.values(viejos).reduce((n, h) => n + Object.keys(h).length, 0);
  return {
    ...j, antiguas, novedad: Object.keys(j.hechos).length > 0,
    hechos: escuela ? { [ESCUELA]: escuela } : {},
    ultimo: j.ultimo[ESCUELA] ? { [ESCUELA]: j.ultimo[ESCUELA] } : {},
  };
}

/** Entiende lo que haya guardado, sea de la versión que sea. */
export function lee(texto: string | null): Datos {
  const vacio: Datos = { version: 2, jugadores: [], actual: 0, sonido: true, vibra: true, teclas: true, partida: null };
  const crudo = JSON.parse(texto ?? 'null') as (Partial<Omit<Datos, 'version'>> & { version?: number }) | null;
  if (!crudo || (crudo.version !== 1 && crudo.version !== 2) || !Array.isArray(crudo.jugadores)) return vacio;
  let jugadores = crudo.jugadores
    .filter((j) => typeof j?.nombre === 'string')
    .map((j) => ({ ...jugadorNuevo(j.nombre, 14), ...j }));
  let partida = crudo.partida ?? null;
  if (crudo.version === 1) {
    jugadores = jugadores.map(actualiza);
    if (partida && String(partida.modo) !== ESCUELA) partida = null;
  }
  return { ...vacio, ...crudo, version: 2, jugadores, partida, actual: Math.min(crudo.actual ?? 0, Math.max(0, jugadores.length - 1)) };
}

function carga(): Datos {
  try {
    return lee(localStorage.getItem(CLAVE));
  } catch {
    return lee(null); // sin permiso para guardar, o datos estropeados: se empieza de cero
  }
}

export const datos = carga();

export function guarda(): void {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(datos));
  } catch { /* se jugará sin recordar nada */ }
}

/** Lo que ya se había jugado de este nivel, o nada si la partida a medias es de otro o si el tablero ha cambiado. */
export function rastroDe(p: PartidaAMedias | null, quien: number, modo: number, numero: number, marca: number): string {
  if (!p || p.jugador !== quien || p.modo !== modo || p.numero !== numero) return '';
  // La escuela es la de siempre.
  return p.marca === marca || (p.marca === undefined && String(modo) === ESCUELA) ? p.rastro : '';
}

export const jugador = (): Jugador => datos.jugadores[datos.actual]!;

export const estrella = (j: Jugador, modo: number, numero: number): 0 | 1 | 2 => j.hechos[modo]?.[numero] ?? 0;

/** Estrellas de un modo, o todas las que tiene. */
export const cuantas = (j: Jugador, modo?: number): number => (modo === undefined
  ? Object.values(j.hechos).reduce((n, h) => n + Object.keys(h).length, j.antiguas)
  : Object.keys(j.hechos[modo] ?? {}).length);

export function apuntaVictoria(j: Jugador, modo: number, numero: number, conPistas: boolean): void {
  const h = (j.hechos[modo] ??= {});
  h[numero] = conPistas ? (h[numero] ?? 1) : 2;
}

/** El nivel que le toca: el último que abrió o, si ya lo hizo, el primero sin hacer a partir de ahí. */
export function siguiente(j: Jugador, modo: number): number {
  let n = Math.max(1, j.ultimo[modo] ?? 1);
  while (j.hechos[modo]?.[n]) n++;
  return n;
}
