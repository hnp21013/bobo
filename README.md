# Bobo eres tú

Puzles infinitos de empujar palabras, al estilo de *Baba Is You*, en castellano y con aire de ZX Spectrum. Hecho para Android y para jugar en familia.

Las reglas del juego están escritas en el tablero con fichas que se empujan. `MURO ES DURO` impide atravesar los muros; si empujas una de sus palabras, la regla se rompe y pasas. `ROCA ES BANDERA` convierte las rocas en banderas.

## ▶ [Jugar](https://hnp21013.github.io/bobo/)

Para **instalarlo en un Android**, abre ese enlace con Chrome y elige *Instalar aplicación* (o *Añadir a pantalla de inicio*) en el menú ⋮. Queda como una aplicación más: a pantalla completa, funciona sin conexión y se actualiza sola. Las estrellas se guardan en el propio móvil.

En el ordenador: flechas para moverse, `Z` deshacer, `R` repetir, `P` pista, `Esc` pausa.

## Qué trae

- **Escuela**: doce niveles hechos a mano, cada uno enseña una sola cosa.
- **Cinco dificultades sin final**: FACILÍSIMO, FÁCIL, NORMAL, DIFÍCIL y GENIO. Dentro de cada una la dificultad sube despacio, y uno de cada cinco niveles es un respiro. Se puede saltar a cualquier nivel.
- El **mismo número es el mismo nivel en todos los móviles**, así que los hermanos pueden comparar «el 12 de FÁCIL».
- **Pistas**: señalan qué empujar ahora. Si ya no se puede ganar, dicen cuántos pasos deshacer.
- **Hasta cuatro jugadores**, cada uno con su nombre, su color y sus estrellas (de oro si fue sin pistas).
- Tocar una casilla explica lo que hay en ella.

## Trabajar en el código

Hace falta [Node](https://nodejs.org) 24 o posterior (`winget install OpenJS.NodeJS.LTS`) y ejecutar `npm install` una vez.

| Orden | Qué hace |
|---|---|
| `npm run dev` | Sirve el juego; muestra también la dirección para abrirlo desde el móvil en la misma wifi |
| `npm run build` | Genera `docs/`, que es la web que publica GitHub Pages, y `dist/bobo.html`, el juego en un solo archivo |
| `npm run apk` | Genera `dist/bobo.apk`, sin Android Studio. La primera vez descarga unos 260 MB en `.herramientas/` |
| `npm test` | Todas las pruebas, incluidas unas que juegan de verdad en un Chrome que imita un móvil |
| `npm run semillas` | Vuelve a elegir los primeros 150 niveles de cada dificultad. **Hay que hacerlo si se toca el generador** |

Para publicar un cambio: `npm run build`, `npm test`, y subirlo a la rama `main`.

Quien prefiera un APK a instalar la web, que tenga en cuenta que `npm run apk` crea la primera vez una clave en `android/bobo.keystore`. **Hay que guardarla** (no está en el repositorio, a propósito): sin ella, el móvil no acepta versiones nuevas encima de la instalada. Y en cada APK nuevo hay que subir `NUMERO` en `herramientas/apk.ts`.

### Cómo está organizado

- `src/juego/` — las reglas, sin nada de dibujos.
  - `motor.ts` calcula qué pasa en cada paso. `resolutor.ts` encuentra soluciones.
  - `generador/recetas.ts` tiene las ideas de los puzles: una *meta* (cómo se gana) y cero o más *candados* (lo que hay que resolver para llegar). `generador.ts` dice qué recetas salen en cada dificultad, de qué tamaño y cómo de duras.
  - `escuela.ts` son los niveles a mano, dibujados con palabras. `palabras.ts` es el vocabulario.
- `src/pantalla/` — los dibujos (`dibujos.ts`, letra a letra), las tipografías y el lienzo de pocos píxeles.
- `src/app/` — pantallas, mandos, sonido y guardado.
- `android/` — la ventana nativa que envuelve el juego.

### Cómo se inventa un nivel

Se elige una receta, se reparten las piezas al azar y el resolutor intenta ganar *como estaba previsto*. Si puede, busca además si hay algún atajo. Con eso se mide la dificultad: tandas de empujones, reglas que cambian, tableros explorados. De varios candidatos se queda con el que toca según el número de nivel. Un nivel sin solución nunca llega a la pantalla.

Para ver muchos niveles de golpe: `node herramientas/galeria.ts niveles.png 1 1 20 5` dibuja los veinte primeros de FÁCIL (0 es FACILÍSIMO y 4, GENIO). Las estadísticas de cada receta salen con `node herramientas/muestra.ts recetas`.
