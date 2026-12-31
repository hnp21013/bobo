// Las ideas de los puzles. Un nivel es una META (cómo se gana) y cero o más CANDADOS (lo que hay que
// resolver para llegar). Combinándolos salen niveles muy distintos con pocas piezas.

import type { Azar } from '../azar.ts';
import type { Parte } from '../resolutor.ts';
import { COSA, COSAS, PROP, TXT_ES, TXT_Y, palabraDe as P, palabraProp } from '../palabras.ts';
import type { Tema } from '../temas.ts';
import { NoCabe, Obra, exige, type Recinto } from './obra.ts';

export type Candado =
  | 'romper'   // un muro cerrado: hay que romper "EL MURO ES DURO"
  | 'malo'     // un cerco de fuego: hay que romper "EL FUEGO ES MALO"
  | 'isla'     // rodeada de agua: hay que tirar una roca
  | 'puente'   // muro con un hueco de agua
  | 'llave'    // muro con una puerta
  | 'apartar'  // muro con una roca en el hueco
  | 'empuja'   // muro cerrado: hay que formar "EL MURO ES EMPUJA"
  | 'flor'     // muro cerrado: hay que formar "EL MURO ES FLOR"
  | 'otro';    // dentro hay otro personaje: hay que ser él

export type Meta =
  | 'directa'    // la bandera es la meta y ya está
  | 'lectura'    // hay varias cosas: hay que leer cuál es la meta
  | 'incompleta' // a "LA BANDERA ES META" le falta una palabra
  | 'bobo'       // no hay bandera: "BOBO ES META"
  | 'boboY'      // "BOBO ERES TÚ Y META"
  | 'otra'       // la regla habla de algo que no está: hay que cambiarla
  | 'prop'       // "LA BANDERA ES DURA": hay que cambiar DURA por META
  | 'encerrada'  // la palabra que falta está dentro de la habitación
  | 'magia';     // no hay bandera, pero "LA FLOR ES BANDERA" la crea

export interface Plan {
  meta: Meta;
  candados: Candado[];
  /** 0: las palabras sueltas encajan de un empujón recto. Más: están descolocadas. */
  lejos: number;
  estorbos: readonly [number, number];
  /** Cosas de más que no hacen falta para nada. */
  senuelos: number;
  ancho: number;
  alto: number;
}

export interface Obrado {
  o: Obra;
  titulo: string;
  /** Lo que hay que ir consiguiendo, en orden, para llegar a la meta. */
  partes: Parte[];
  /** Lo que puede hacer falta empujar cuando ya se ha conseguido todo lo anterior. */
  alFinal: number[];
  /** Lo que tiene que pasar en la solución para que el nivel sea de esta receta. */
  reglasMin: number;
  hundir: boolean;
  abrir: boolean;
  transformar: boolean;
  empujar: boolean;
}

const ES = TXT_ES;
const p = palabraProp;
const TU = p(PROP.TU);
const META = p(PROP.META);
const DURO = p(PROP.DURO);
const EMPUJA = p(PROP.EMPUJA);
const HUNDE = p(PROP.HUNDE);
const MALO = p(PROP.MALO);
const ABRE = p(PROP.ABRE);
const CIERRA = p(PROP.CIERRA);

const conArticulo = (c: number): string => `${COSAS[c]!.articulo} ${COSAS[c]!.nombre}`;
const delArticulo = (c: number): string => (COSAS[c]!.articulo === 'EL' ? `DEL ${COSAS[c]!.nombre}` : `DE LA ${COSAS[c]!.nombre}`);
/** Muchas de esas cosas: ROCAS, BARRILES... El agua y el fuego no se cuentan. */
const muchas = (c: number): string => {
  const { nombre } = COSAS[c]!;
  const nuncaPlural: number[] = [COSA.AGUA, COSA.LAVA, COSA.FUEGO, COSA.HIELO, COSA.CACTUS];
  return nuncaPlural.includes(c) ? nombre : /[AEIOU]$/.test(nombre) ? `${nombre}S` : `${nombre}ES`;
};
/** Elige la forma del adjetivo según el género de la cosa. */
const segun = (c: number, masculino: string, femenino: string): string => (COSAS[c]!.genero === 'f' ? femenino : masculino);

/** Prueba una colocación varias veces hasta que cumpla la condición. */
function busca(crea: () => Recinto, vale: (r: Recinto) => boolean): Recinto {
  for (let i = 0; i < 24; i++) {
    try {
      const r = crea();
      if (vale(r)) return r;
    } catch (e) {
      if (!(e instanceof NoCabe)) throw e;
    }
  }
  throw new NoCabe();
}

export function construye(az: Azar, tema: Tema, plan: Plan): Obrado {
  const { ancho: w, alto: h, meta, candados, lejos } = plan;
  const o = new Obra(w, h, az, tema);
  const todas = Array.from({ length: w * h }, (_, i) => i);

  // ---- Reparto de papeles
  const muros = az.baraja([...tema.muros]);
  const hondos = az.baraja([...tema.hondos]);
  const malos = az.baraja([...tema.malos]);
  const metas = az.baraja([...tema.metas]);
  const otros = az.baraja([...tema.otros]);
  const empujable = az.uno(tema.empujables);
  const muroFijo = muros[0]!;
  const premio = metas[0]!;
  const premio2 = metas[1]!;
  const otro = otros[0]!;

  const fijas: number[][] = [];
  const fija = (...frase: number[]) => {
    if (!fijas.some((f) => f.join() === frase.join())) fijas.push(frase);
  };
  const sueltos: (() => void)[] = [];
  const res: Obrado = {
    o, titulo: '', partes: [], alFinal: [], reglasMin: 0, hundir: false, abrir: false, transformar: false, empujar: false,
  };
  let parteMeta: Parte | null = null;
  let metaTrasCandado = false;

  /** El trozo de suelo más grande que queda libre entre esas casillas. */
  const suelo = (celdas: number[]): number[] => {
    const quedan = new Set(celdas.filter((c) => o.vacia(c)));
    let mejor: number[] = [];
    while (quedan.size) {
      const primera = quedan.values().next().value as number;
      const z = o.zona(primera).filter((c) => quedan.has(c));
      for (const c of z) quedan.delete(c);
      quedan.delete(primera);
      if (z.length > mejor.length) mejor = z;
    }
    return mejor;
  };

  // ---- Habitaciones: dónde va cada candado
  const n = candados.length;
  const recintos: Recinto[] = [];
  let zonaInicio = todas;
  let zonaPremio = todas;
  /** Zona grande que se abre con el primer candado, si la hay. */
  let zonaIntermedia: number[] = [];
  /** Para cada candado, dónde se juega con sus palabras y dónde se deja la cosa que hace falta. */
  const juega: number[][] = [];
  const almacen: number[][] = [];

  const de = (r: Recinto) => [...r.dentro, ...r.borde];
  const menos = (celdas: number[], r: Recinto) => {
    const quita = new Set(de(r));
    return celdas.filter((c) => !quita.has(c));
  };
  const habitacion = (max: number, min: number): Recinto => {
    const forma = az.hasta(10);
    const a = az.entre(1, max);
    const b = az.entre(1, max);
    exige(a * b >= min);
    return o.habitacion(forma < 5 ? 'esquina' : forma < 9 ? 'lado' : 'centro', a, b);
  };
  /** Una habitación que quepa entera en esa zona. */
  const habitacionEn = (celdas: number[], amplia: boolean, c: Candado): Recinto => {
    const zona = new Set(celdas);
    const min = c === 'apartar' || c === 'empuja' || c === 'otro' ? 4 : 2;
    return busca(() => habitacion(amplia || min > 2 ? 3 : 2, min), (q) => de(q).every((x) => zona.has(x)));
  };
  const seAbreEntera = (c: Candado) => c === 'romper' || c === 'malo';
  const esCosa = (c: Candado) => c === 'isla' || c === 'puente' || c === 'llave';

  if (n === 1) {
    const c = candados[0]!;
    const amplia = w * h >= 72;
    const r = c !== 'otro' && meta !== 'encerrada' && az.porciento(35)
      ? busca(() => o.tabique(amplia ? az.entre(2, 3) : 2), () => true)
      : habitacionEn(todas, amplia, c);
    recintos.push(r);
    zonaInicio = menos(todas, r);
    zonaPremio = r.dentro;
    juega.push(zonaInicio);
    almacen.push(zonaInicio);
  } else if (n >= 2) {
    const [c1, c2] = candados as [Candado, Candado];
    const formas = ['cadena'];
    if (seAbreEntera(c1) && candados.slice(1).some(esCosa)) formas.push('almacen', 'almacen');
    if (n === 2 && !['apartar', 'otro', 'empuja', 'llave'].includes(c1) && !['apartar', 'otro', 'empuja'].includes(c2)) formas.push('muralla');
    const forma = az.uno(formas);

    let campo = todas; // donde se construye lo que falta
    let guarda: number[] | null = null; // la habitación que hace de almacén
    const quedan = [...candados];
    if (forma === 'cadena') {
      // El tablero se parte en dos, y al otro lado está el resto.
      const largo = Math.max(w, h);
      const r = busca(
        () => o.tabique(az.entre((largo >> 1) - 1, largo >> 1)),
        (q) => q.dentro.length >= 24 && q.dentro.length <= (w * h) / 2 + 4,
      );
      recintos.push(r);
      zonaInicio = menos(todas, r);
      juega.push(zonaInicio);
      almacen.push(zonaInicio);
      campo = r.dentro;
      quedan.shift();
    } else if (forma === 'almacen') {
      // Una habitación pequeña guarda lo que hace falta para el siguiente candado.
      const r = busca(() => o.habitacion(az.porciento(70) ? 'esquina' : 'lado', az.entre(1, 2), az.entre(1, 2)), () => true);
      recintos.push(r);
      campo = menos(todas, r);
      guarda = r.dentro;
      quedan.shift();
    }

    let resto: number[];
    if (quedan.length === 2) {
      // Dos cercos, uno dentro de otro.
      const zona = new Set(campo);
      const cercos = { fuera: null as Recinto | null, dentro: null as Recinto | null };
      const lado = az.entre(1, 2);
      busca(() => {
        const [f, d] = o.muralla(lado, lado === 1 ? 2 : az.entre(1, 2));
        cercos.fuera = f;
        cercos.dentro = d;
        return f;
      }, (q) => de(q).every((c) => zona.has(c)));
      recintos.push(cercos.fuera!, cercos.dentro!);
      resto = menos(campo, cercos.fuera!);
      zonaPremio = cercos.dentro!.dentro;
    } else {
      const r = habitacionEn(campo, false, quedan[0]!);
      recintos.push(r);
      resto = menos(campo, r);
      zonaPremio = r.dentro;
    }

    if (forma === 'cadena') zonaIntermedia = resto;
    else zonaInicio = resto;
    if (forma === 'almacen') {
      juega.push(resto);
      almacen.push(resto);
    }
    for (const c of quedan) {
      juega.push(resto);
      almacen.push(guarda && esCosa(c) ? guarda : resto);
      if (esCosa(c)) guarda = null; // el almacén solo guarda una cosa
    }
  }

  // ---- Candados
  const usaMuroFijo = () => fija(P(muroFijo), ES, DURO);
  const cerca = (r: Recinto, material: number, puerta?: number): void => {
    const paso = puerta === undefined ? null : az.uno(r.pasos);
    for (const c of r.borde) {
      if (!o.vacia(c)) continue; // el cerco de dentro de una muralla comparte casillas con el de fuera
      o.pon(c, paso && c === paso.c ? puerta! : material);
      if (material === muroFijo && !(paso && c === paso.c)) o.dura[c] = 1;
    }
    if (paso) o.reserva(o.hacia(paso.c, paso.dir), o.hacia(paso.c, ((paso.dir + 2) % 4) as 0 | 1 | 2 | 3));
  };
  let hondo = 0;
  let roto = 0;

  candados.forEach((tipo, i) => {
    const r = recintos[i]!;
    const zona = () => suelo(juega[i]!);
    const deposito = () => suelo(almacen[i]!);
    switch (tipo) {
      case 'romper': {
        // Si otro candado ya usa el muro fijo, este se hace de otro material.
        const material = candados.length > 1 ? muros[1]! : muros[0]!;
        exige(roto === 0);
        roto++;
        cerca(r, material);
        sueltos.push(() => { o.fraseSuelta(zona(), [P(material), ES, DURO]); });
        res.partes.push({ objetivo: { regla: [material, DURO], activa: false }, mueve: [P(material), ES, DURO] });
        res.reglasMin++;
        res.titulo ||= az.uno([`${conArticulo(material)} ${segun(material, 'DURO', 'DURA')}`, `AL OTRO LADO ${delArticulo(material)}`, `${conArticulo(premio)} ${segun(premio, 'PRISIONERO', 'PRISIONERA')}`]);
        break;
      }
      case 'malo': {
        const malo = malos[0]!;
        cerca(r, malo);
        sueltos.push(() => { o.fraseSuelta(zona(), [P(malo), ES, MALO]); });
        res.partes.push({ objetivo: { regla: [malo, MALO], activa: false }, mueve: [P(malo), ES, MALO] });
        res.reglasMin++;
        res.titulo ||= az.uno([`¡CUIDADO CON ${conArticulo(malo)}!`, `UN CERCO DE ${muchas(malo)}`, `¿ES ${segun(malo, 'MALO', 'MALA')} ${conArticulo(malo)}?`]);
        break;
      }
      case 'isla':
      case 'puente': {
        const agua = hondos[hondo++]!;
        exige(agua !== undefined);
        if (tipo === 'isla') cerca(r, agua);
        else {
          cerca(r, muroFijo, agua);
          usaMuroFijo();
        }
        fija(P(agua), ES, HUNDE);
        fija(P(empujable), ES, EMPUJA);
        sueltos.push(() => {
          const d = deposito();
          o.pon(o.hueco(d, (c) => o.empujable(c)), empujable);
          if (plan.senuelos === 0 && az.porciento(35)) {
            const q = d.filter((c) => o.libre(c) && o.empujable(c));
            if (q.length > 6) o.pon(az.uno(q), empujable);
          }
        });
        res.partes.push({ objetivo: { quita: agua }, mueve: [empujable] });
        res.hundir = true;
        res.titulo ||= tipo === 'isla'
          ? az.uno([`LA ISLA ${delArticulo(premio)}`, `${conArticulo(empujable)} AL AGUA`.replace('AL AGUA', agua === COSA.AGUA ? 'AL AGUA' : agua === COSA.LAVA ? 'A LA LAVA' : 'AL HOYO')])
          : az.uno([`TAPA ${conArticulo(agua)}`, `UN PUENTE DE ${muchas(empujable)}`]);
        break;
      }
      case 'llave': {
        cerca(r, muroFijo, COSA.PUERTA);
        usaMuroFijo();
        fija(P(COSA.LLAVE), ES, ABRE);
        fija(P(COSA.PUERTA), ES, CIERRA);
        sueltos.push(() => { o.pon(o.hueco(deposito(), (c) => o.empujable(c)), COSA.LLAVE); });
        res.partes.push({ objetivo: { quita: COSA.PUERTA }, mueve: [COSA.LLAVE] });
        res.abrir = true;
        res.titulo ||= az.uno(['LA LLAVE Y LA PUERTA', 'TOC, TOC', '¿QUIÉN TIENE LA LLAVE?', 'ABRE LA PUERTA']);
        break;
      }
      case 'apartar': {
        cerca(r, muroFijo, empujable);
        usaMuroFijo();
        fija(P(empujable), ES, EMPUJA);
        sueltos.push(() => {
          const z = zona().filter((c) => o.libre(c) && o.empujable(c));
          for (let k = az.hasta(3); k > 0 && z.length > 8; k--) {
            const c = az.uno(z.filter((q) => o.libre(q)));
            if (c !== undefined) o.pon(c, empujable);
          }
        });
        res.empujar = true;
        res.alFinal.push(empujable);
        res.titulo ||= az.uno([`APARTA ${conArticulo(empujable)}`, `${conArticulo(empujable)} EN LA PUERTA`, '¡A EMPUJAR!']);
        break;
      }
      case 'empuja': {
        cerca(r, muroFijo);
        usaMuroFijo();
        exige(r.dentro.length >= 3);
        if (az.porciento(50)) {
          sueltos.push(() => o.fraseRota(zona(), [P(muroFijo), ES, EMPUJA], lejos));
        } else {
          sueltos.push(() => {
            const f = o.fraseSuelta(zona(), [P(empujable), ES, EMPUJA]);
            o.relevo(zona(), f, 0, P(muroFijo), lejos);
            o.pon(o.hueco(zona(), (c) => o.empujable(c)), empujable);
          });
        }
        res.partes.push({ objetivo: { regla: [muroFijo, EMPUJA], activa: true }, mueve: [P(muroFijo), P(empujable), ES, EMPUJA] });
        res.alFinal.push(muroFijo);
        res.reglasMin++;
        res.titulo ||= az.uno([`${segun(muroFijo, 'UN', 'UNA')} ${COSAS[muroFijo]!.nombre} QUE SE MUEVE`, '¡EMPUJA FUERTE!', `EMPUJA ${conArticulo(muroFijo)}`]);
        break;
      }
      case 'flor': {
        cerca(r, muroFijo);
        usaMuroFijo();
        if (az.porciento(60)) {
          sueltos.push(() => o.fraseRota(zona(), [P(muroFijo), ES, P(COSA.FLOR)], lejos));
        } else {
          sueltos.push(() => {
            const f = o.fraseSuelta(zona(), [P(empujable), ES, P(COSA.FLOR)]);
            o.relevo(zona(), f, 0, P(muroFijo), lejos);
          });
        }
        res.partes.push({ objetivo: { quita: muroFijo }, mueve: [P(muroFijo), P(empujable), ES, P(COSA.FLOR)] });
        res.reglasMin++;
        res.transformar = true;
        res.titulo ||= az.uno(['PRIMAVERA', 'FLORES POR TODAS PARTES', '¡QUÉ BIEN HUELE!']);
        break;
      }
      case 'otro': {
        cerca(r, muroFijo);
        usaMuroFijo();
        o.pon(o.hueco(r.dentro), otro);
        sueltos.push(() => {
          const f = o.fraseSuelta(zona(), [P(COSA.BOBO), ES, TU]);
          o.relevo(zona(), f, 0, P(otro), lejos);
        });
        res.partes.push({ objetivo: { regla: [otro, TU], activa: true }, mueve: [P(otro), P(COSA.BOBO), ES, TU] });
        res.reglasMin++;
        res.titulo ||= az.uno(['¿QUIÉN ERES?', `AHORA ERES ${conArticulo(otro)}`, 'CAMBIO DE PIEL', `${conArticulo(otro)} LO SABE`]);
        break;
      }
    }
  });
  if (!candados.includes('otro') && meta !== 'boboY') fijas.unshift([P(COSA.BOBO), ES, TU]);

  // ---- Meta
  const ultima = () => suelo(zonaPremio);
  const primera = () => suelo(zonaInicio);
  /** Dónde se juega con las palabras de la meta: al principio o, si hay sitio, tras el primer candado. */
  const zonaMeta = () => {
    const z = suelo(zonaIntermedia);
    metaTrasCandado = z.length >= 14 && az.porciento(50);
    return metaTrasCandado ? z : primera();
  };
  const inicioLejosDe: number[] = [];
  const ponPremio = (cosa: number, cuantos = 1): void => {
    for (let k = 0; k < cuantos; k++) {
      const c = o.hueco(ultima());
      o.pon(c, cosa);
      inicioLejosDe.push(c);
    }
  };

  switch (meta) {
    case 'directa':
      fija(P(premio), ES, META);
      sueltos.unshift(() => ponPremio(premio));
      res.titulo ||= az.uno(['UN PASEO', `HASTA ${conArticulo(premio)}`, `BUSCANDO ${conArticulo(premio)}`, 'EL LABERINTO']);
      break;
    case 'lectura': {
      const [a, b, c] = metas as [number, number, number];
      fija(P(a), ES, META);
      fija(P(b), ES, MALO);
      if (az.porciento(60)) fija(P(c), ES, DURO);
      sueltos.unshift(() => {
        ponPremio(a);
        for (const cosa of [b, c]) {
          // En los tableros grandes hay más cosas que mirar.
          for (let k = az.entre(1, 3) + (w * h >= 72 ? 2 : 0); k > 0; k--) o.pon(o.hueco(ultima()), cosa);
        }
      });
      res.titulo ||= az.uno(['LEE CON ATENCIÓN', '¿CUÁL ES LA META?', '¡OJO CON LO QUE TOCAS!', 'NO TE FÍES']);
      break;
    }
    case 'incompleta':
      sueltos.unshift(() => ponPremio(premio));
      sueltos.push(() => o.fraseRota(zonaMeta(), [P(premio), ES, META], lejos));
      parteMeta = { objetivo: { regla: [premio, META], activa: true }, mueve: [P(premio), ES, META] };
      res.reglasMin++;
      res.titulo ||= az.uno(['FALTA UNA PALABRA', 'COMPLETA LA FRASE', 'CASI, CASI...', 'LA FRASE ROTA']);
      break;
    case 'encerrada':
      sueltos.unshift(() => {
        const c = o.hueco(primera());
        o.pon(c, premio);
        inicioLejosDe.push(c);
      });
      sueltos.push(() => o.fraseRota(primera(), [P(premio), ES, META], lejos, ultima()));
      res.partes.push({ objetivo: { regla: [premio, META], activa: true }, mueve: [P(premio), ES, META] });
      res.reglasMin++;
      res.titulo = az.uno(['LA PALABRA ENCERRADA', '¿QUIÉN HA GUARDADO ESTO?', 'SÁCALA DE AHÍ']);
      break;
    case 'bobo':
      res.alFinal.push(P(COSA.BOBO), ES, META);
      sueltos.push(() => o.fraseRota(ultima(), [P(COSA.BOBO), ES, META], lejos));
      res.reglasMin++;
      res.titulo ||= az.uno(['¿Y LA META?', 'AQUÍ FALTA ALGO', 'NO HAY PREMIO...']);
      break;
    case 'boboY':
      res.alFinal.push(P(COSA.BOBO), ES, TU, TXT_Y, META);
      sueltos.push(() => {
        const z = primera();
        const f = o.fraseSuelta(z, [P(COSA.BOBO), ES, TU]);
        const y = o.hacia(f.celdas[2]!, f.dir);
        const m = o.hacia(f.celdas[2]!, f.dir, 2);
        const zz = new Set(primera());
        exige(zz.has(y) && zz.has(m));
        const arriba = ((f.dir + (az.porciento(50) ? 1 : 3)) % 4) as 0 | 1 | 2 | 3;
        const otroLado = az.porciento(50) ? arriba : (((arriba + 2) % 4) as 0 | 1 | 2 | 3);
        const dy = az.entre(1, 2);
        const dm = az.entre(1, 2);
        const cy = o.hacia(y, arriba, dy);
        const cm = o.hacia(m, otroLado, dm);
        const detras = [o.hacia(y, arriba, dy + 1), o.hacia(m, otroLado, dm + 1)];
        exige([cy, cm, ...detras].every((c) => c >= 0 && zz.has(c) && o.libre(c)));
        o.pon(cy, TXT_Y);
        o.pon(cm, META);
        o.reserva(y, m, ...detras);
      });
      res.reglasMin++;
      res.titulo ||= az.uno(['TÚ Y...', 'LA PALABRA MÁS CORTA', 'UNA FRASE MÁS LARGA']);
      break;
    case 'otra':
      sueltos.unshift(() => ponPremio(premio2));
      sueltos.push(() => {
        const z = zonaMeta();
        const f = o.fraseSuelta(z, [P(premio), ES, META]);
        o.relevo(suelo(z), f, 0, P(premio2), lejos);
      });
      parteMeta = { objetivo: { regla: [premio2, META], activa: true }, mueve: [P(premio), P(premio2), ES, META] };
      res.reglasMin++;
      res.titulo ||= az.uno([`¿DÓNDE ESTÁ ${conArticulo(premio)}?`, `MEJOR ${conArticulo(premio2)}`, 'CAMBIO DE PLANES']);
      break;
    case 'prop': {
      const mala = az.porciento(50) ? DURO : MALO;
      sueltos.unshift(() => ponPremio(premio));
      sueltos.push(() => {
        const z = zonaMeta();
        const f = o.fraseSuelta(z, [P(premio), ES, mala]);
        o.relevo(suelo(z), f, 2, META, lejos);
      });
      parteMeta = { objetivo: { regla: [premio, META], activa: true }, mueve: [P(premio), ES, mala, META] };
      res.reglasMin++;
      res.titulo ||= az.uno([`UNA ${COSAS[premio]!.nombre} MUY RARA`, mala === DURO ? '¡QUÉ COSA MÁS DURA!' : '¡NO TOCAR!', 'CAMBIA UNA PALABRA']);
      break;
    }
    case 'magia': {
      const magico = az.porciento(50) ? COSA.FLOR : empujable;
      exige(!(candados.includes('flor') && magico === COSA.FLOR));
      fija(P(premio), ES, META);
      sueltos.unshift(() => ponPremio(magico, candados.length ? 1 : az.entre(1, 3)));
      sueltos.push(() => o.fraseRota(zonaMeta(), [P(magico), ES, P(premio)], lejos));
      parteMeta = { objetivo: { quita: magico }, mueve: [P(magico), ES, P(premio)] };
      res.reglasMin++;
      res.transformar = true;
      res.titulo ||= az.uno(['ABRACADABRA', `${conArticulo(magico)} ${segun(magico, 'MÁGICO', 'MÁGICA')}`, '¡TACHÁN!']);
      break;
    }
  }

  // ---- Montaje: primero lo que va contra el borde, luego lo suelto.
  const estorbo = candados.includes('romper') && n === 1 ? muros[1]! : muroFijo;
  const cuantosEstorbos = az.entre(plan.estorbos[0], plan.estorbos[1]);
  if (cuantosEstorbos > 0) fija(P(estorbo), ES, DURO);
  o.frasesFijas(fijas);
  // La primera zona no debe quedar partida en trozos por los carteles.
  const total = zonaInicio.filter((c) => o.vacia(c)).length;
  exige(primera().length >= total - 3);
  for (const s of sueltos) s();
  if (parteMeta) res.partes.splice(metaTrasCandado ? 1 : 0, 0, parteMeta);
  // Una roca que tapa el paso, o un muro que ya se empuja, hacen falta también en lo que viene luego.
  for (const parte of res.partes) parte.mueve.push(...res.alFinal);

  // ---- TÚ, lejos de la meta si se puede
  const z0 = primera();
  const lejosDe = inicioLejosDe[0];
  let candidatas = z0.filter((c) => o.libre(c));
  exige(candidatas.length > 0);
  if (lejosDe !== undefined && !candados.length) {
    const minimo = Math.min(4 + az.hasta(4), ((w + h) / 2) | 0);
    candidatas = candidatas.filter((c) => o.distancia(c, lejosDe) >= minimo);
    exige(candidatas.length > 0);
  }
  const inicio = az.uno(candidatas);
  o.pon(inicio, COSA.BOBO);

  // ---- Obstáculos y cosas de más
  for (let k = 0; k < plan.senuelos; k++) {
    const libres = primera().filter((c) => o.libre(c) && o.empujable(c));
    exige(libres.length > 10);
    const cosa = az.uno([P(az.uno(metas)), P(az.uno(otros)), empujable, P(COSA.FLOR), P(empujable)]);
    // Una roca de más solo tiene sentido si las rocas se empujan.
    if (cosa === empujable && !fijas.some((f) => f[0] === P(empujable) && f[2] === EMPUJA)) continue;
    o.pon(az.uno(libres), cosa);
  }
  if (cuantosEstorbos > 0) o.estorbos(o.zona(inicio), estorbo, cuantosEstorbos);
  return res;
}
