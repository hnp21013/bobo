# Bobo eres tú

Puzles infinitos de empujar palabras, al estilo de *Baba Is You*, en castellano y con aire de ZX Spectrum. Hecho para Android y para jugar en familia.

Las reglas del juego están escritas en el tablero con fichas que se empujan. `MURO ES DURO` impide atravesar los muros; si empujas una de sus palabras, la regla se rompe y pasas. `ROCA ES BANDERA` convierte las rocas en banderas.

## ▶ [Jugar](https://hnp21013.github.io/bobo/)

Para **instalarlo en un Android**, abre ese enlace con Chrome y elige *Instalar aplicación* (o *Añadir a pantalla de inicio*) en el menú ⋮. Queda como una aplicación más: a pantalla completa, funciona sin conexión y se actualiza sola. Las estrellas se guardan en el propio móvil.

En el móvil, además de las teclas de la pantalla:

- **deslizar el dedo** da un solo paso; si al final no se levanta, se sigue andando;
- **tocar con dos dedos**, o **dejar uno puesto** un momento, deshace un paso;
- **tocar una casilla** explica lo que hay en ella.

En el ordenador: flechas para moverse, `Z` deshacer, `R` repetir, `P` pista, `Esc` pausa.

## Qué trae

- **Escuela**: doce niveles hechos a mano, cada uno enseña una sola cosa.
- **Cinco dificultades sin final**: FÁCIL, NORMAL, DIFÍCIL, GENIO y DIABÓLICO. Cada nivel obliga a descubrir al menos una idea poco evidente: ser el muro, tirar una palabra al agua para hacer un puente, convertir a Bobo en lo que haga falta... Lo difícil es que se te ocurra, no empujar mucho. Se puede saltar a cualquier nivel.
- El **mismo número es el mismo nivel en todos los móviles**, así que los hermanos pueden comparar «el 12 de FÁCIL».
- **Pistas** en dos tiempos: las primeras dan que pensar («¿y si tú fueras el muro?») y no quitan la estrella de oro; las siguientes señalan qué empujar. Si ya no se puede ganar, dicen cuántos pasos deshacer.
- **Hasta cuatro jugadores**, cada uno con su nombre, su color y sus estrellas (de oro si nadie le dijo qué empujar).

## Trabajar en el código

Hace falta [Node](https://nodejs.org) 24 o posterior (`winget install OpenJS.NodeJS.LTS`) y ejecutar `npm install` una vez.

| Orden | Qué hace |
|---|---|
| `npm run dev` | Sirve el juego; muestra también la dirección para abrirlo desde el móvil en la misma wifi |
| `npm run build` | Genera `docs/`, que es la web que publica GitHub Pages, y `dist/bobo.html`, el juego en un solo archivo |
| `npm run apk` | Genera `dist/bobo.apk`, sin Android Studio. La primera vez descarga unos 260 MB en `.herramientas/` |
| `npm test` | Todas las pruebas, incluidas unas que juegan de verdad en un Chrome que imita un móvil |
| `npm run cosecha` | Pone a los talleres a inventar niveles. Tarda un par de horas y se puede parar y seguir. Ver más abajo |
| `npm run reparto` | Escoge de la cosecha los niveles de cada dificultad y los escribe en `banco.ts` |
| `npm run orden` | Ordena los niveles escogidos para que se lean bien, sin cambiar el acertijo. Una pasada tarda unos veinte minutos |

Para publicar un cambio: `npm run build`, `npm test`, y subirlo a la rama `main`.

Quien prefiera un APK a instalar la web, que tenga en cuenta que `npm run apk` crea la primera vez una clave en `android/bobo.keystore`. **Hay que guardarla** (no está en el repositorio, a propósito): sin ella, el móvil no acepta versiones nuevas encima de la instalada. Y en cada APK nuevo hay que subir `NUMERO` en `herramientas/apk.ts`.

### Cómo está organizado

- `src/juego/` — las reglas, sin nada de dibujos.
  - `motor.ts` calcula qué pasa en cada paso. `palabras.ts` es el vocabulario. `escuela.ts`, los niveles a mano.
  - `explorador.ts` recorre *todos* los tableros a los que se puede llegar en un nivel. Con ese mapa, `resolutor.ts` encuentra la solución más sencilla y `pista.ts` da los consejos. `esencia.ts` aparta antes lo que nunca se podrá mover, para que sea rápido.
  - `generador/` inventa los niveles: `talleres.ts` y `trucos.ts` ponen la materia prima, `forja.ts` la hace evolucionar, `ideas.ts` decide si un nivel vale la pena, `orden.ts` lo deja presentable, `banco.ts` guarda los escogidos y `generador.ts` los sirve. Los títulos y las pistas de pensar están en `titulos.ts`.
- `src/pantalla/` — los dibujos (`dibujos.ts`, letra a letra), las tipografías y el lienzo de pocos píxeles.
- `src/app/` — pantallas, mandos, sonido y guardado.
- `android/` — la ventana nativa que envuelve el juego.

### Cómo se dibuja

Todo sale de un lienzo de unos 216 × 480 píxeles gordos con los quince colores del Spectrum, sin suavizar nada. Los dibujos respetan la norma de la máquina: **dos colores por cada bloque de 8 × 8**. Hay pruebas que lo vigilan, también en la portada mientras se mueve.

- `portada.ts` compone la portada para cualquier pantalla: la ilustración (`reflejo.ts`, en cinco tamaños) se apoya en el borde y nunca se estira. Al cargar, llegan primero los píxeles por tercios y luego los colores, como en la cinta.
- `retratos.ts` tiene los Bobos de 32 × 32 de los menús y los carteles; `dibujos.ts`, las cosas del tablero y las caras que ponen.
- `efectos.ts` son las chispas, ondas, puertas que se abren y cosas que se hunden. Cada efecto se dibuja a partir del tiempo que lleva, sin recordar nada.
- `trama.ts` es la matriz de Bayer con la que se hacen los fundidos: nada es medio transparente, solo hay más o menos puntos.

Quien tenga puesto en el móvil «reducir el movimiento» no ve temblores, destellos del borde ni barridos entre pantallas.

### Cómo se inventa un nivel

No hay plantillas: los niveles **evolucionan**. Un *taller* toma un tablero, lo retoca (mueve una palabra, pone un estorbo en mitad del camino, injerta un trozo de otro nivel) y, si lo que sale es nuevo o más limpio, se lo queda y sigue a partir de ahí. Hay diecinueve talleres, cada uno con su vocabulario y sus manías.

Lo que decide si un nivel vale es la idea que obliga a tener. Con el mapa completo del nivel se puede **demostrar que una idea es imprescindible**: se le quita el efecto a una regla (por ejemplo, «el muro eres tú») y, si entonces ya no hay manera de ganar, es que hacía falta descubrirla. Cada idea puntúa según lo rara que es, y la dificultad de un nivel sale de lo raras que son sus ideas y de lo enredado que es llevarlas a cabo. Empujar mucho sin tener que pensar no puntúa.

Recién cosechado, un nivel está apretado y lleno de palabras que no dicen nada, que solo están ahí para tapar un paso. Cuesta leerlo. Así que después se **ordena**: esas palabras se cambian por muros y cajas, con su regla (`VALLA ES DURO`, `CAJA ES EMPUJA`) escrita en un borde; las reglas que nadie puede tocar se llevan también a los bordes, y se busca algo más de sitio y unos muros con cierta simetría. Se prueban miles de cambios por nivel, y cada uno solo se acepta si siguen haciendo falta exactamente las mismas ideas y la dificultad es la que le toca.

Para renovar todos los niveles, por ejemplo después de cambiar algo en `src/juego/generador/`:

```
npm run cosecha -- nueva 2     # cada taller parte de cero, dos veces
npm run cosecha -- cruce 1     # y luego, de lo mejor de todos los demás
npm run reparto                # escoge
npm run orden -- 1             # pone orden; cada pasada mejora un poco la anterior
npm run orden -- 2
```

Lo cosechado se queda en `.cosecha/`. Si solo se cambia la forma de puntuar o las cuestas de dificultad (en `DIFICULTADES`), basta con repetir desde el reparto.

Cuando en una dificultad se acaban los niveles escogidos, el juego inventa más en el propio móvil: toma uno de los buenos y lo hace evolucionar hasta que es otro, igual de retorcido.

Para verlos sin jugarlos: `node herramientas/muestra.ts 3 1 10` escribe los diez primeros de GENIO con el cuento de su solución (0 es FÁCIL y 4, DIABÓLICO), y `node herramientas/galeria.ts niveles.png 3 1 24 6` los dibuja.
