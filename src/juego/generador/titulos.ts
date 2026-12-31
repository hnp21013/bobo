// El título de cada nivel y las pistas "de pensar". Los dos salen de las ideas que hacen falta para
// ganarlo: el título las insinúa y las pistas las cuentan más claro, sin decir qué empujar.

import { COSA, COSAS, PROP, PROPIEDADES, TXT_NOMBRE, TXT_PROP, fraseDe, propConcordada } from '../palabras.ts';
import type { Clave } from './formato.ts';

const el = (c: number): string => (c === COSA.BOBO ? 'BOBO' : `${COSAS[c]!.articulo} ${COSAS[c]!.nombre}`);
const del = (c: number): string => (c === COSA.BOBO ? 'DE BOBO' : COSAS[c]!.articulo === 'EL' ? `DEL ${COSAS[c]!.nombre}` : `DE LA ${COSAS[c]!.nombre}`);
const al = (c: number): string => (c === COSA.BOBO ? 'A BOBO' : COSAS[c]!.articulo === 'EL' ? `AL ${COSAS[c]!.nombre}` : `A LA ${COSAS[c]!.nombre}`);
/** Como complemento: "mira el agua", pero "mira a Bobo". */
const aEl = (c: number): string => (c === COSA.BOBO ? 'A BOBO' : el(c));
const nombre = (c: number): string => COSAS[c]!.nombre;
/** Un verbo no lleva ES delante: "el muro es duro", pero "el agua hunde". */
const esVerbo = (p: number): boolean => p === PROP.HUNDE || p === PROP.ABRE || p === PROP.CIERRA;

const MAX_TITULO = 26;

/**
 * Títulos para un nivel que necesita una idea. Los `claros` casi la cuentan. Los `velados` no nombran nada de lo
 * que hay en el tablero ni de lo que hay que hacer con ello: se entienden después de haber ganado.
 */
export interface Titulos { claros: string[]; velados: string[] }

export function titulosDe(k: Clave, soyBobo: boolean): Titulos {
  switch (k.que) {
    case 'palabra al agua': return {
      claros: ['LAS PALABRAS SE HUNDEN', 'MEDIA PALABRA BASTA', 'PALABRA PUENTE'],
      velados: ['SIN PALABRAS', 'EN POCAS PALABRAS', 'NI UNA PALABRA MÁS', 'A BUEN ENTENDEDOR...', 'TRÁGATE TUS PALABRAS', 'PALABRAS MAYORES', '¿CUÁL SOBRA?'],
    };
    case 'ida y vuelta': return {
      claros: ['ROMPER PARA ARREGLAR', 'COMO ESTABA ANTES', 'DESHAZ LO ANDADO'],
      velados: ['IDA Y VUELTA', 'PRÉSTAMO', 'QUITA Y PON', 'DOS VECES LO MISMO', 'AHORA VUELVO', 'DONDE DIJE DIGO...', 'UN PASO ATRÁS'],
    };
    case 'sacrificio': return {
      claros: ['NO LLEGAN TODOS', 'ALGUIEN TIENE QUE CAER'],
      velados: ['UNO MENOS', 'ADIÓS, COMPAÑERO', 'GAJES DEL OFICIO', 'TODO SEA POR LA CAUSA', 'NO SE PUEDE TENER TODO'],
    };
    case 'varios': return {
      claros: ['SOMOS MUCHOS', 'DE DOS EN DOS'],
      velados: ['TODOS A UNA', 'EN COMPAÑÍA', 'LA UNIÓN HACE LA FUERZA', 'CUANTOS MÁS, MEJOR'],
    };
    default:
  }
  const { sujeto: s, objeto } = k;
  if (objeto < TXT_PROP) {
    const o = objeto - TXT_NOMBRE;
    if (k.que === 'romper') return {
      claros: ['QUE NO CAMBIE NADA', 'DEJA DE CAMBIAR', 'BASTA DE MAGIA'],
      velados: ['SIN TRAMPA NI CARTÓN', 'MEJOR TAL COMO ESTÁ', 'QUÉDATE COMO ESTÁS'],
    };
    if (s === COSA.BOBO) return {
      claros: [soyBobo ? 'YA NO SERÁS BOBO' : 'POBRE BOBO', `DE BOBO A ${nombre(o)}`, 'NI SOMBRA DE BOBO'],
      velados: ['LA GRAN TRANSFORMACIÓN', 'NO TE RECONOZCO', 'QUIÉN TE HA VISTO...', 'NUEVA VIDA'],
    };
    if (o === COSA.BOBO) return {
      claros: [`¿BOBO ERA ${el(s)}?`, 'FÁBRICA DE BOBOS', 'UN BOBO MÁS'],
      velados: ['ÉRAMOS POCOS...', '¿DE DÓNDE HA SALIDO?', 'UNA CARA CONOCIDA', 'COMO DOS GOTAS...'],
    };
    return {
      claros: [`DE ${nombre(s)} A ${nombre(o)}`, `${nombre(s)} CON DISFRAZ`],
      velados: ['ALQUIMIA', 'ABRACADABRA', 'METAMORFOSIS', 'NADA POR AQUÍ...', 'LA VARITA MÁGICA', 'VISTO Y NO VISTO'],
    };
  }
  const p = objeto - TXT_PROP;
  if (k.que === 'romper') {
    switch (p) {
      case PROP.EMPUJA: return {
        claros: [`NO EMPUJES ${aEl(s)}`, 'MEJOR SIN EMPUJAR', `A TRAVÉS ${del(s)}`],
        velados: ['DEMASIADA FUERZA', 'MÁS VALE MAÑA QUE FUERZA', 'CON DELICADEZA', 'DE PUNTILLAS', 'ENTRE SIN LLAMAR', 'COMO UN FANTASMA'],
      };
      case PROP.META: return {
        claros: ['OLVIDA LA META', '¿Y SI ESA NO ES LA META?', 'UNA META DE MENTIRA', 'ROMPE LO QUE TE GUSTA'],
        velados: ['GATO POR LIEBRE', 'LAS APARIENCIAS ENGAÑAN', 'DEMASIADO BONITO', 'NO TE LO CREAS', 'CANTOS DE SIRENA'],
      };
      case PROP.ABRE: return {
        claros: [`¿PARA QUÉ QUIERES ${aEl(s)}?`, 'ESO YA NO ABRE'],
        velados: ['NI FALTA QUE HACE', 'SOBRA UNA HERRAMIENTA', 'FUERA DE SERVICIO'],
      };
      case PROP.TU: return {
        claros: ['TÚ, QUIETO', 'DEJA DE SER TÚ'],
        velados: ['NO ESTORBES', 'QUIETO PARADO', 'ESTATUAS'],
      };
      default: return {
        claros: [`¿DE VERDAD ${esVerbo(p) ? '' : 'ES '}${propConcordada(p, s)}?`],
        velados: ['NORMAS SON NORMAS', 'ESO ESTORBA', 'REGLA NÚMERO UNO', 'HECHA LA LEY...', 'SALTARSE LAS REGLAS'],
      };
    }
  }
  switch (p) {
    case PROP.TU: return s === COSA.BOBO ? {
      claros: ['VUELVE A SER BOBO', 'EL REGRESO DE BOBO', 'BOBO SOY YO'],
      velados: ['EL REGRESO', 'HOGAR, DULCE HOGAR', 'VUELTA A CASA'],
    } : {
      claros: [`${el(s)} SOY YO`, `SÉ ${el(s)}`, `VIDA ${del(s)}`, `CORAZÓN ${del(s)}`, `ME SIENTO ${nombre(s)}`],
      velados: ['CAMBIO DE PIEL', 'OTRO PUNTO DE VISTA', '¿QUIÉN SOY HOY?', 'EN CUERPO AJENO', 'CARNAVAL', 'CRISIS DE IDENTIDAD', 'DOBLE VIDA', 'DE INCÓGNITO', 'PONTE EN SU LUGAR', '¿SEGURO QUE SOY YO?', 'EL DISFRAZ PERFECTO'],
    };
    case PROP.META: return s === COSA.BOBO && soyBobo ? {
      claros: ['LA META ERES TÚ', 'EL PREMIO ERES TÚ'],
      velados: ['NO BUSQUES MÁS', 'MÍRATE AL ESPEJO', 'MÁS CERCA, IMPOSIBLE', 'YA HAS LLEGADO', 'EL VIAJE INTERIOR'],
    } : s === COSA.BOBO ? {
      claros: ['BUSCANDO A BOBO', '¡VIVA BOBO!', 'BOBO VALE UN TESORO', 'CARRERA A BOBO'],
      velados: ['UN VIEJO AMIGO', 'EL REENCUENTRO', '¿TE ACUERDAS DE ÉL?'],
    } : {
      claros: ['META INESPERADA', `¡VIVA ${el(s)}!`, `CARRERA ${al(s)}`, `${nombre(s)}, DULCE ${nombre(s)}`],
      velados: ['UN PREMIO MUY RARO', 'EL TESORO ESCONDIDO', 'DELANTE DE TUS NARICES', 'DONDE MENOS TE LO ESPERAS', 'EL PREMIO ERA OTRO', 'SORPRESA, SORPRESA', 'QUIEN LA SIGUE...'],
    };
    case PROP.EMPUJA: return s === COSA.BOBO ? {
      claros: ['EMPUJA A BOBO', 'BOBO ES UN BULTO'],
      velados: ['¡QUITA DE EN MEDIO!', 'UN PESO MUERTO', 'A EMPUJONES'],
    } : {
      claros: [`EMPUJA ${el(s)}`, `${nombre(s)} CON RUEDAS`, 'TODO SE PUEDE MOVER'],
      velados: ['MUDANZA', 'A EMPUJONES', 'CAMBIO DE MUEBLES', 'LA FE MUEVE MONTAÑAS', 'HAZ SITIO'],
    };
    case PROP.ABRE: return {
      claros: s === COSA.BOBO ? ['BOBO CERRAJERO', 'NO HACE FALTA LLAVE'] : ['¿ESO ES UNA LLAVE?', `¿QUÉ ABRE ${el(s)}?`],
      velados: ['ÁBRETE, SÉSAMO', 'TOC, TOC', 'GANZÚA', 'CERRAJERO LOCO', 'PASE USTED'],
    };
    case PROP.CIERRA: return {
      claros: ['TODO ES UNA PUERTA', 'BUSCA LA CERRADURA', `PUERTA DE ${nombre(s)}`],
      velados: ['CERRADO POR FUERA', 'CERRADO POR VACACIONES', 'VUELVA USTED MAÑANA', 'A CAL Y CANTO'],
    };
    case PROP.DURO: return {
      claros: [`${el(s)} NO PASA`, 'MÁS DURO TODAVÍA'],
      velados: ['UN BUEN TOPE', 'HASTA AQUÍ', 'CONTRA LA PARED', 'DE AQUÍ NO PASAS'],
    };
    case PROP.HUNDE: return {
      claros: [`¡QUE SE HUNDE ${el(s)}!`],
      velados: ['ARENAS MOVEDIZAS', 'AL FONDO', 'TIERRA, TRÁGAME', 'TOCADO Y HUNDIDO', 'GLUB, GLUB'],
    };
    default: return {
      claros: ['EL MALO DE LA PELÍCULA', '¡QUÉ MALA IDEA!', 'HACERSE EL MALO'],
      velados: ['POR LAS BRAVAS', 'EL MUNDO AL REVÉS', 'CON AMIGOS ASÍ...', 'PELIGRO, PELIGRO'],
    };
  }
}

/**
 * Todos los títulos que le van bien a un nivel. Con `claro` pueden contar la idea principal, que para empezar
 * ayuda; si no, solo insinúan alguna de las que hacen falta. `soyBobo` es si se juega siendo Bobo de principio
 * a fin: si no, "la meta es Bobo" no quiere decir "la meta eres tú".
 */
export function titulosPara(claves: readonly Clave[], soyBobo: boolean, claro: boolean): string[] {
  const todos = claro ? claves.slice(0, 1).flatMap((k) => { const t = titulosDe(k, soyBobo); return [...t.claros, ...t.velados]; })
    : claves.flatMap((k) => titulosDe(k, soyBobo).velados);
  const caben = todos.filter((t) => t.length <= MAX_TITULO);
  return caben.length ? caben : ['PIENSA UN POCO'];
}

/** Cuenta una idea sin decir cómo llevarla a cabo. */
export function consejo(k: Clave, soyBobo: boolean): string {
  switch (k.que) {
    case 'palabra al agua': return 'UNA PALABRA TAMBIÉN PUEDE HUNDIRSE Y ABRIR CAMINO. ¿CUÁL NO TE HACE FALTA?';
    case 'ida y vuelta': return 'A VECES HAY QUE DESHACER UNA REGLA Y VOLVER A MONTARLA DESPUÉS.';
    case 'sacrificio': return 'SI SOIS VARIOS, NO HACE FALTA QUE LLEGUÉIS TODOS.';
    case 'varios': return 'SE PUEDE SER MÁS DE UNO A LA VEZ.';
    default:
  }
  const { sujeto: s, objeto } = k;
  if (objeto < TXT_PROP) {
    const o = objeto - TXT_NOMBRE;
    return k.que === 'romper' ? `HAY QUE CONSEGUIR QUE ${el(s)} DEJE DE CONVERTIRSE EN ${nombre(o)}.`
      : s === COSA.BOBO ? `¿Y SI BOBO SE CONVIRTIERA EN ${nombre(o)}?` : `${el(s)} PUEDE CONVERTIRSE EN ${nombre(o)}.`;
  }
  const p = objeto - TXT_PROP;
  if (k.que === 'romper') {
    // Romperla hay que romperla; a veces, para volver a montarla después.
    return p === PROP.META ? `AUNQUE TE GUSTE, HAY QUE ROMPER ESTA REGLA: ${fraseDe(s, objeto)}.`
      : p === PROP.EMPUJA ? `PIENSA QUÉ PASARÍA SI ${el(s)} NO SE PUDIERA EMPUJAR.`
        : p === PROP.TU ? `CONVIENE QUE ${el(s)} DEJE DE SER TÚ.`
          : `HAY UNA REGLA QUE ESTORBA: ${esVerbo(p) ? `${el(s)} ${PROPIEDADES[p]!.nombre}` : fraseDe(s, objeto)}.`;
  }
  switch (p) {
    case PROP.TU: return s === COSA.BOBO ? 'EN ALGÚN MOMENTO TENDRÁS QUE SER BOBO.' : `¿Y SI TÚ FUERAS ${el(s)}?`;
    case PROP.META: return s === COSA.BOBO && soyBobo ? 'LA META PUEDE SER CUALQUIER COSA... ¡HASTA TÚ!' : `LA META PUEDE SER CUALQUIER COSA. MIRA BIEN ${aEl(s)}.`;
    case PROP.EMPUJA: return `¿Y SI ${el(s)} SE PUDIERA EMPUJAR?`;
    case PROP.ABRE: return s === COSA.BOBO ? '¿Y SI NO HICIERA FALTA LLAVE? BOBO TAMBIÉN PUEDE ABRIR.' : `CUALQUIER COSA PUEDE SER UNA LLAVE. ¿Y SI ABRE ${el(s)}?`;
    case PROP.CIERRA: return `LO QUE CIERRA SE PUEDE ABRIR. ¿Y SI CIERRA ${el(s)}?`;
    case PROP.HUNDE: return `TE VENDRÍA BIEN QUE ${el(s)} HUNDIERA COSAS.`;
    default: return `TE VENDRÍA BIEN QUE ${el(s)} FUERA ${propConcordada(p, s)}.`;
  }
}
