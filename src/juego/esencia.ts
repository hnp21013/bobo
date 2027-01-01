// Separa lo que nunca se podrá mover (los muros, las frases arrinconadas contra el borde...) de lo
// que puede cambiar. En un tablero normal quedan unas diez piezas de cuarenta, y el ordenador puede
// repasar todas las posibilidades en un momento.
//
// Ante la duda, algo se considera móvil: así las soluciones son siempre las mismas, solo que se
// encuentran antes.

import { ABA, DER, MUERTO, Motor, NADIE, type Dir, type Fondo } from './motor.ts';
import {
  PROP, TXT_ES, TXT_NOMBRE, TXT_PROP, TXT_Y, esNombre, esPalabra, esPropiedad, palabraDe,
} from './palabras.ts';

export interface Esencia {
  motor: Motor;
  /** El tablero, solo con lo que puede cambiar. */
  estado: Uint8Array;
  /** Qué objeto del tablero completo es cada uno. */
  quienes: number[];
}

const SENTIDOS: readonly Dir[] = [DER, ABA];

export function esencia(ancho: number, alto: number, completo: Uint8Array): Esencia {
  const n = completo.length / 2;
  const entero = new Motor(ancho, alto, n);
  entero.carga(completo);
  const { celdas, vecino } = entero;
  const hacia = (c: number, dir: number): number => vecino[(dir & 3) * celdas + c]!;

  // Qué hay en cada casilla: un objeto, NADIE, o VARIOS.
  const VARIOS = 254;
  const hay = new Uint8Array(celdas).fill(NADIE);
  for (let i = 0; i < n; i++) {
    const c = completo[n + i]!;
    if (c !== MUERTO) hay[c] = hay[c] === NADIE ? i : VARIOS;
  }
  const tipoEn = (c: number): number => completo[hay[c]!]!;

  // Se empieza suponiendo que todas las palabras y todo lo que es DURO está fijo, y se va
  // descartando lo que no, hasta que nada cambia.
  const fija = new Uint8Array(celdas);
  const duros = new Set<number>();
  for (let t = 0; t < TXT_NOMBRE; t++) if (entero.props[t] === 1 << PROP.DURO && entero.transforma[t] === -1) duros.add(t);
  for (let c = 0; c < celdas; c++) if (hay[c]! < VARIOS && (esPalabra(tipoEn(c)) || duros.has(tipoEn(c)))) fija[c] = 1;

  const sueltas = { nombre: false, propiedad: false, es: false, y: false };
  const repasaSueltas = (): void => {
    sueltas.nombre = sueltas.propiedad = sueltas.es = sueltas.y = false;
    for (let i = 0; i < n; i++) {
      const c = completo[n + i]!;
      if (c === MUERTO || fija[c]) continue;
      const t = completo[i]!;
      if (esNombre(t)) sueltas.nombre = true;
      else if (esPropiedad(t)) sueltas.propiedad = true;
      else if (t === TXT_ES) sueltas.es = true;
      else if (t === TXT_Y) sueltas.y = true;
    }
  };

  /**
   * Qué dice, y dirá siempre, la frase que pasa por un ES fijo en ese sentido: una regla, ninguna
   * (null), o 'abierta' si aún se puede cambiar o alargar.
   */
  const lee = (es: number, dir: Dir): readonly [number, number] | null | 'abierta' => {
    const antes = hacia(es, dir + 2);
    const tras = hacia(es, dir);
    if (antes === MUERTO || (fija[antes] && !esNombre(tipoEn(antes)))) return null;
    if (tras === MUERTO || (fija[tras] && !esNombre(tipoEn(tras)) && !esPropiedad(tipoEn(tras)))) return null;
    if (!fija[antes] && !sueltas.nombre) return null;
    if (!fija[tras] && !sueltas.nombre && !sueltas.propiedad) return null;
    if (!fija[antes] || !fija[tras]) return 'abierta';
    for (const punta of [hacia(antes, dir + 2), hacia(tras, dir)]) {
      if (punta === MUERTO) continue;
      if (fija[punta] ? tipoEn(punta) === TXT_Y : sueltas.y) return 'abierta';
    }
    return [tipoEn(antes) - TXT_NOMBRE, tipoEn(tras)];
  };

  /** ¿Será esa cosa siempre DURO y nada más? */
  const siempreDuro = (cosa: number): boolean => {
    for (let i = 0; i < n; i++) {
      const c = completo[n + i]!;
      if (completo[i] !== palabraDe(cosa) || c === MUERTO) continue;
      if (!fija[c]) return false;
      for (const dir of SENTIDOS) {
        const v = hacia(c, dir);
        if (v === MUERTO) continue;
        if (!fija[v]) {
          if (sueltas.es || sueltas.y) return false;
        } else if (tipoEn(v) === TXT_Y) return false;
        else if (tipoEn(v) === TXT_ES) {
          const r = lee(v, dir);
          if (r === 'abierta' || (r && r[1] !== TXT_PROP + PROP.DURO)) return false;
        }
      }
    }
    return true;
  };

  /**
   * ¿Se podría empujar esa palabra a lo largo de esa línea? Una fila de palabras se mueve toda a la
   * vez: hace falta sitio en una punta para ella y en la otra para quien empuja.
   */
  const seMueve = (c: number, dir: Dir): boolean => {
    for (const d of [dir, dir + 2]) {
      let v = hacia(c, d);
      while (v !== MUERTO && fija[v] && esPalabra(tipoEn(v))) v = hacia(v, d);
      if (v === MUERTO || fija[v]) return false;
    }
    return true;
  };

  for (let cambia = true; cambia;) {
    cambia = false;
    repasaSueltas();
    for (let c = 0; c < celdas; c++) {
      if (!fija[c] || !esPalabra(tipoEn(c))) continue;
      if (!seMueve(c, DER) && !seMueve(c, ABA)) continue;
      fija[c] = 0;
      cambia = true;
    }
    if (cambia) continue;
    for (const t of duros) {
      if (siempreDuro(t)) continue;
      duros.delete(t);
      for (let c = 0; c < celdas; c++) if (fija[c] && tipoEn(c) === t) fija[c] = 0;
      cambia = true;
    }
  }

  const fondo = { tipo: new Uint8Array(celdas).fill(NADIE), reglas: [] as [number, number][], eses: [] as [number, Dir][] };
  for (let c = 0; c < celdas; c++) {
    if (!fija[c]) continue;
    fondo.tipo[c] = tipoEn(c);
    if (tipoEn(c) !== TXT_ES) continue;
    for (const dir of SENTIDOS) {
      const r = lee(c, dir);
      if (r === 'abierta') fondo.eses.push([c, dir]);
      else if (r) fondo.reglas.push([r[0], r[1]]);
    }
  }
  const quienes: number[] = [];
  for (let i = 0; i < n; i++) if (completo[n + i] !== MUERTO && !fija[completo[n + i]!]) quienes.push(i);
  const estado = Uint8Array.from([...quienes.map((i) => completo[i]!), ...quienes.map((i) => completo[n + i]!)]);
  const motor = new Motor(ancho, alto, quienes.length, fondo satisfies Fondo);
  motor.carga(estado);
  return { motor, estado, quienes };
}
