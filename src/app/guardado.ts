// Lo que se recuerda de un día para otro: jugadores, niveles superados y ajustes.

const CLAVE = 'bobo-eres-tu';

export interface Jugador {
  nombre: string;
  /** Color de su Bobo (9..15). */
  color: number;
  /** Por modo: niveles superados. 2 si fue sin pistas, 1 si hubo ayuda. */
  hechos: Record<string, Record<number, 1 | 2>>;
  /** Por modo: el último nivel que se abrió. */
  ultimo: Record<string, number>;
  /** Propiedades cuya explicación ya se ha visto. */
  vistas: number[];
}

export interface Datos {
  version: 1;
  jugadores: Jugador[];
  actual: number;
  sonido: boolean;
  vibra: boolean;
  /** Mostrar las teclas en pantalla (deslizar el dedo funciona siempre). */
  teclas: boolean;
  /** Partida a medias, para seguir donde se dejó. */
  partida: { jugador: number; modo: number; numero: number; rastro: string } | null;
}

export const COLORES_BOBO = [14, 13, 11, 12, 15, 10] as const;
export const MAX_JUGADORES = 4;
export const MAX_NOMBRE = 10;

export const jugadorNuevo = (nombre: string, color: number): Jugador => ({ nombre, color, hechos: {}, ultimo: {}, vistas: [] });

function carga(): Datos {
  const vacio: Datos = { version: 1, jugadores: [], actual: 0, sonido: true, vibra: true, teclas: true, partida: null };
  try {
    const crudo = JSON.parse(localStorage.getItem(CLAVE) ?? 'null') as Partial<Datos> | null;
    if (!crudo || crudo.version !== 1 || !Array.isArray(crudo.jugadores)) return vacio;
    const jugadores = crudo.jugadores
      .filter((j) => typeof j?.nombre === 'string')
      .map((j) => ({ ...jugadorNuevo(j.nombre, 14), ...j }));
    return { ...vacio, ...crudo, jugadores, actual: Math.min(crudo.actual ?? 0, Math.max(0, jugadores.length - 1)) };
  } catch {
    return vacio; // sin permiso para guardar, o datos estropeados: se empieza de cero
  }
}

export const datos = carga();

export function guarda(): void {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(datos));
  } catch { /* se jugará sin recordar nada */ }
}

export const jugador = (): Jugador => datos.jugadores[datos.actual]!;

export const estrella = (j: Jugador, modo: number, numero: number): 0 | 1 | 2 => j.hechos[modo]?.[numero] ?? 0;

export const cuantas = (j: Jugador, modo?: number): number =>
  (modo === undefined ? Object.values(j.hechos) : [j.hechos[modo] ?? {}]).reduce((n, h) => n + Object.keys(h).length, 0);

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
