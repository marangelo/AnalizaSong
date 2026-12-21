# Detector de acordes

Aplicación web que detecta los acordes de una canción a partir de un archivo
de audio. **Todo el análisis ocurre en el navegador** con procesamiento de
señales (DSP): no se usa IA, ni servicios en la nube, ni modelos locales, y el
audio nunca se sube al servidor.

Subes un MP3, WAV u OGG y la app lo muestra como un editor musical:

- **Reproductor** con barra de progreso y herramientas de **volumen**, **tempo**
  (50–150 % sin cambiar el tono), **capo** y **transponer**.
- **Fila de pulsos** que avanza con la canción: una celda por pulso, una línea
  gruesa en cada compás y el acorde escrito cuando cambia.
- **Diagramas de guitarra** de los acordes de la canción; el que suena se
  marca y tocar uno salta a la siguiente vez que aparece.

## Requisitos

- **Docker** con **Docker Compose v2** (probado con Kiri y Docker 27).
- Puertos libres: **84** (app) y **5173** (Vite).
- Nada más: PHP, Composer, Node y pnpm corren dentro de los contenedores.

## Levantar el proyecto

Desde la carpeta del proyecto:

```bash
docker compose up -d
```

Luego abre **http://localhost:84**.

La primera vez tarda unos minutos, porque descarga las imágenes, instala
`vendor/` y `node_modules/`, crea el `.env`, genera `APP_KEY` y corre las
migraciones (todo lo hace el script `docker/preparar.sh`). Si abres la
página antes de que Vite termine de arrancar, se verá sin estilos; recarga.

| Acción                                | Comando                                             |
| ------------------------------------- | --------------------------------------------------- |
| Detener                               | `docker compose stop`                               |
| Ver la salida de Vite (`npm run dev`) | `docker compose logs -f node_songs`                 |
| Pruebas de PHP (PHPUnit)              | `docker compose exec web_songs php artisan test`    |
| Pruebas del analizador (Vitest)       | `docker compose exec node_songs npx pnpm run test`  |
| Build de producción                   | `docker compose exec node_songs npx pnpm run build` |
| Artisan / Composer                    | `docker compose exec web_songs php artisan …`       |

> **Atajos opcionales en Windows:** `songs.ps1` envuelve esos comandos
> (`./songs.ps1 iniciar` levanta todo y abre el navegador, `./songs.ps1 pruebas`
> corre PHPUnit + Vitest, `./songs.ps1` lista el resto). No es obligatorio.

### Servicios

| Servicio     | Imagen                  | Para qué                                                                                     |
| ------------ | ----------------------- | -------------------------------------------------------------------------------------------- |
| `web_songs`  | `kooldev/php:8.4-nginx` | Laravel con nginx en el puerto 84                                                            |
| `node_songs` | `kooldev/php:8.4-node`  | Servidor de Vite (5173). Lleva PHP porque Wayfinder ejecuta `artisan`; pnpm se usa con `npx` |

Son imágenes publicadas por kool: no hay Dockerfile ni nada que construir.

`vendor/` y `node_modules/` viven en **volúmenes de Docker**, no en la carpeta
del proyecto: leerlos a través del montaje de Windows hacía que cada petición
tardara ~19 s (ahora ~0,5 s). Por eso tu editor no ve esas carpetas.

**Sin servidor de base de datos.** El analizador corre en el navegador y no
guarda nada. Sesiones y caché van en archivos; el login del starter kit (que
hoy no se usa) guarda sus usuarios en SQLite, `database/database.sqlite`, que
el contenedor crea solo.

## Stack

- Laravel 13 con el starter kit de React (Inertia, React 19, TypeScript,
  Tailwind CSS 4, Vite+ con pnpm).
- [Meyda](https://meyda.js.org/) (MIT) para la FFT y el cromagrama.
- [Tonal](https://github.com/tonaljs/tonal) (MIT) para nombres y transposición
  de acordes.
- Vitest (incluido en Vite+) para las pruebas del analizador.

## Cómo funciona el algoritmo

El código está en `resources/js/lib/acordes/`, en TypeScript puro y sin
dependencias de React, para poder reutilizarlo (por ejemplo, con el micrófono
en la fase 2).

1. **Decodificar** (`audio.ts`): `AudioContext.decodeAudioData` lee el archivo y
   se mezclan los canales a mono. Es lo único que corre en el hilo principal,
   porque `AudioContext` no existe en los Web Workers.
2. **Reducir la tasa** (`remuestreo.ts`): de 44,1/48 kHz a ~22 kHz. Los acordes
   viven por debajo de ~5 kHz, así que se procesa la mitad de ventanas y se
   gana resolución en los graves.
3. **Cromagrama** (`cromagrama.ts`): ventanas de 4096 muestras con salto de
   2048 y ventana Hann. Meyda calcula por ventana un vector de 12 notas
   (C, C#, …, B), que se normaliza (norma L2 = 1). También se guarda la
   energía RMS de cada ventana.
4. **Plantillas** (`plantillas.ts`): un vector binario por acorde (C mayor =
   C, E, G). En la fase 1 son 24: 12 mayores y 12 menores. El registro ya trae
   `7`, `maj7`, `m7`, `sus2`, `sus4` y `dim` listos para activar.
5. **Tempo y pulsos** (`ritmo.ts`): la envolvente de ataques es el flujo
   espectral (cuánto sube el espectro logarítmico entre ventanas de 1024
   muestras, salto de 256). El tempo sale de su autocorrelación, con
   preferencia por ~120 BPM. Los pulsos forman una **rejilla de tempo
   constante**: se prueban periodos a ±3 % y todas las fases, y gana la
   rejilla que cae sobre más ataques. Si no hay ritmo claro se usan 120 BPM.
6. **Un acorde por pulso** (`sincronizar.ts`, `clasificador.ts`): el
   cromagrama se promedia dentro de cada pulso (ponderado por energía) y se
   compara con cada plantilla por similitud coseno. Si la energía o la mejor
   similitud quedan bajo un umbral, el pulso es **N** (sin acorde). Así los
   cambios de acorde caen siempre sobre un pulso.
7. **Compás y suavizado** (`suavizado.ts`), a elegir en la interfaz:
    - **HMM + Viterbi** (por defecto): los estados son los 24 acordes más N y
      la emisión sale de la similitud. Una primera pasada ubica en qué pulso
      del compás (4/4) suelen cambiar los acordes; la segunda cobra menos por
      cambiar al inicio del compás (permanencia 0,5) que a mitad (0,7) o en
      los otros pulsos (0,8). La preferencia es suave: un acorde que entra a
      mitad de compás se sigue detectando en su pulso. Viterbi encuentra la secuencia más probable en
      O(T·S).
    - **Filtro de mediana**: mediana de 3 pulsos de la similitud de cada
      plantilla; luego se vuelve a elegir la mejor.
8. **Segmentos** (`sincronizar.ts`): los pulsos consecutivos con el mismo
   acorde se unen en `{ acorde, inicio, fin, confianza }`.
9. **Web Worker** (`analizador.worker.ts`, `cliente.ts`): todo corre fuera
   del hilo principal y reporta el progreso, así la interfaz no se congela.
   Una canción de 3 minutos tarda unos 7 s en analizarse.

La transposición (`transponer.ts`) usa Tonal.js y respeta la preferencia por
sostenidos o bemoles. Los diagramas (`guitarra.ts`) tienen formas abiertas y
con cejilla para los 24 acordes; con capo en el traste _n_ se muestra la forma
que suena igual _n_ semitonos más abajo (capo 2 + forma de G = A).

### Límites (léelos antes de confiar en el resultado)

Este enfoque clásico (cromagrama + plantillas + HMM) tiene una precisión
esperada de **~60–75 % en pop/rock**. Úsalo como guía, no como partitura.

- **Solo mayores y menores** en la fase 1: un `G7` aparecerá como `G`, un
  `Am7` como `Am` o `C`.
- **Sin bajo ni inversiones**: `C/E` se detecta como `C` (no se distingue la
  nota del bajo).
- **Percusión y voces** ensucian el cromagrama; las mezclas muy cargadas o con
  mucha distorsión bajan la precisión.
- **Afinación**: se asume La = 440 Hz. Una grabación desafinada medio semitono
  puede confundir acordes vecinos.
- **Cambios dentro del pulso** se pierden: hay un acorde por pulso, y el HMM
  prefiere cambiar al inicio del compás.
- **Sin tonalidad**: no se estima la tonalidad de la canción (fase 2).
- **Compás de 4/4 siempre**: los valses (3/4) y compases irregulares se
  dibujan en grupos de 4.
- **Tempo constante**: la rejilla asume que el tempo no cambia. En grabaciones
  en vivo sin metrónomo, con _ritardando_ o sin percusión, los pulsos pueden
  irse corriendo respecto de la música.

## Pruebas

- **Vitest** (98 pruebas): acordes sintéticos generados con senoidales (C =
  C4+E4+G4, Am = A3+C4+E4, G, Em, F, D, F#m, A#), inversiones, ruido de fondo,
  silencio, 44,1/48 kHz, la progresión C–Am–F–G con los tres métodos de
  suavizado, mediana y Viterbi con secuencias ruidosas, el protocolo del worker,
  la transposición, tempo y pulsos con pistas de golpes a 90/100/120/140 BPM,
  cambios de acorde al inicio del compás con anacrusa,
  las 24 posiciones de guitarra (cuerda por cuerda) y las utilidades de la
  interfaz.
- **PHPUnit** (42 pruebas): las del starter kit (autenticación, ajustes) más la
  página principal.

## Estructura

```
docker/                     Script de arranque y ajuste de php-fpm
resources/js/lib/acordes/   Analizador (TypeScript puro) y sus pruebas
resources/js/hooks/         useAnalizadorAcordes, useReproductor
resources/js/components/analizador/   Componentes de la página
resources/js/pages/analizador.tsx     Página principal ("/")
```

## Fase 2 (planeada)

- Guardar las canciones analizadas por usuario (SQLite basta; MySQL solo si
  algún día se publica para muchos usuarios). La autenticación del
  starter kit (registro, 2FA, passkeys) ya está activa; `/dashboard` hoy
  redirige al analizador.
- Detección en vivo con el micrófono: `analizarMuestras` recibe muestras de
  cualquier origen.
- Acordes extendidos (7, sus, dim) y detección de tonalidad.
