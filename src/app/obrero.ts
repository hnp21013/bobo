// Trabajador en segundo plano: genera niveles y busca pistas sin que el juego dé tirones.

import { genera } from '../juego/generador/generador.ts';
import type { Nivel } from '../juego/nivel.ts';
import { buscaPista } from '../juego/pista.ts';

export type Encargo =
  | { id: number; orden: 'genera'; dif: number; numero: number }
  | { id: number; orden: 'pista'; nivel: Nivel; estado: Uint8Array; atras: Uint8Array[] };

self.onmessage = (e: MessageEvent<Encargo>) => {
  const m = e.data;
  try {
    const valor = m.orden === 'genera' ? genera(m.dif, m.numero) : buscaPista(m.nivel, m.estado, m.atras);
    self.postMessage({ id: m.id, valor });
  } catch (error) {
    self.postMessage({ id: m.id, error: String(error) });
  }
};
