import { Head } from '@inertiajs/react';
import { AudioLines, Pause, Play, RefreshCw, SkipBack } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BarraHerramientas } from '@/components/analizador/barra-herramientas';
import { BarraProgreso } from '@/components/analizador/barra-progreso';
import { CarrilPulsos } from '@/components/analizador/carril-pulsos';
import { CuadriculaCompases } from '@/components/analizador/cuadricula-compases';
import { ListaAcordes } from '@/components/analizador/lista-acordes';
import { MiniReproductor } from '@/components/analizador/mini-reproductor';
import { PanelDiagramas } from '@/components/analizador/panel-diagramas';
import { ProgresoAnalisis } from '@/components/analizador/progreso-analisis';
import { SelectorTema } from '@/components/analizador/selector-tema';
import {
    formatearTiempo,
    indicePulso,
    indiceSegmento,
    nombreAccesible,
    siguienteAcorde,
} from '@/components/analizador/utilidades';
import { ZonaCarga } from '@/components/analizador/zona-carga';
import { Button } from '@/components/ui/button';
import { useAnalizadorAcordes } from '@/hooks/use-analizador-acordes';
import { useReproductor } from '@/hooks/use-reproductor';
import { acordesPorPulso, transponerSegmentos } from '@/lib/acordes';
import type { MetodoSuavizado, PreferenciaAlteracion } from '@/lib/acordes';
import { cn } from '@/lib/utils';

type Pestana = 'diagramas' | 'cuadricula' | 'lista';

const PESTANAS: { valor: Pestana; titulo: string }[] = [
    { valor: 'diagramas', titulo: 'Diagramas' },
    { valor: 'cuadricula', titulo: 'Cuadrícula' },
    { valor: 'lista', titulo: 'Lista' },
];

/** Nombre del archivo sin la extensión. */
const tituloDeArchivo = (nombre: string) => nombre.replace(/\.[^.]+$/, '');

const METODOS: { valor: MetodoSuavizado; titulo: string; detalle: string }[] = [
    {
        valor: 'hmm',
        titulo: 'HMM + Viterbi',
        detalle: 'Cambios más estables (recomendado)',
    },
    {
        valor: 'mediana',
        titulo: 'Filtro de mediana',
        detalle: 'Más rápido, sigue cambios cortos',
    },
];

export default function Analizador() {
    const analizador = useAnalizadorAcordes();
    const [archivo, setArchivo] = useState<File | null>(null);
    const [metodo, setMetodo] = useState<MetodoSuavizado>('hmm');
    const [semitonos, setSemitonos] = useState(0);
    const [preferencia, setPreferencia] =
        useState<PreferenciaAlteracion>('sostenidos');
    const [capo, setCapo] = useState(0);
    const [pestana, setPestana] = useState<Pestana>('diagramas');
    const [tamano, setTamano] = useState(1);
    const [cabeceraVisible, setCabeceraVisible] = useState(true);
    const cabeceraRef = useRef<HTMLDivElement>(null);

    // URL local del archivo para el <audio>; se libera al cambiar de archivo
    const url = useMemo(
        () => (archivo ? URL.createObjectURL(archivo) : null),
        [archivo],
    );
    useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

    const reproductor = useReproductor(url);
    const { resultado, estado } = analizador;

    const segmentos = useMemo(
        () =>
            resultado
                ? // Transponer cambia cómo suena; el capo, la forma que se toca
                  transponerSegmentos(
                      resultado.segmentos,
                      semitonos - capo,
                      preferencia,
                  )
                : [],
        [resultado, semitonos, capo, preferencia],
    );
    const duracion = reproductor.duracion || resultado?.duracion || 0;
    const indiceActual = indiceSegmento(segmentos, reproductor.tiempo);
    const actual = segmentos[indiceActual] ?? null;
    const siguiente = siguienteAcorde(segmentos, indiceActual);

    const ritmo = resultado?.ritmo;
    const celdas = useMemo(
        () =>
            ritmo && resultado
                ? acordesPorPulso(segmentos, ritmo.pulsos, resultado.duracion)
                : [],
        [segmentos, ritmo, resultado],
    );
    const pulsoActual = ritmo
        ? indicePulso(ritmo.pulsos, reproductor.tiempo)
        : -1;
    const acordesDistintos = useMemo(
        () =>
            new Set(segmentos.map((s) => s.acorde).filter((a) => a !== 'N'))
                .size,
        [segmentos],
    );

    // El mini reproductor aparece cuando los controles salen de la pantalla
    useEffect(() => {
        const cabecera = cabeceraRef.current;
        if (!cabecera) return;
        const observador = new IntersectionObserver(([entrada]) =>
            setCabeceraVisible(entrada.isIntersecting),
        );
        observador.observe(cabecera);
        return () => observador.disconnect();
    }, [estado]);

    const analizar = (nuevo: File, metodoElegido = metodo) => {
        setArchivo(nuevo);
        setSemitonos(0);
        setCapo(0);
        void analizador.analizar(nuevo, { metodoSuavizado: metodoElegido });
    };

    const cambiarMetodo = (nuevo: MetodoSuavizado) => {
        setMetodo(nuevo);
        if (archivo && estado === 'listo') {
            reproductor.audioRef.current?.pause();
            void analizador.analizar(archivo, { metodoSuavizado: nuevo });
        }
    };

    const empezarDeNuevo = () => {
        reproductor.audioRef.current?.pause();
        analizador.reiniciar();
        setArchivo(null);
    };

    // Barra espaciadora: reproducir/pausar (salvo si el foco está en un control)
    useEffect(() => {
        if (estado !== 'listo') return;
        const alTeclado = (e: KeyboardEvent) => {
            const objetivo = e.target as HTMLElement;
            if (
                e.code !== 'Space' ||
                objetivo.closest(
                    'button, input, select, textarea, [role="slider"]',
                )
            )
                return;
            e.preventDefault();
            reproductor.alternar();
        };
        window.addEventListener('keydown', alTeclado);
        return () => window.removeEventListener('keydown', alTeclado);
    }, [estado, reproductor.alternar]);

    const analizando = estado === 'decodificando' || estado === 'analizando';

    return (
        <>
            <Head title="Analizador" />
            <div className="min-h-dvh bg-background text-foreground">
                <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
                    <div className="flex items-center gap-2.5">
                        <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                            <AudioLines aria-hidden className="size-5" />
                        </span>
                        <span className="font-semibold tracking-tight">
                            Detector de acordes
                        </span>
                    </div>
                    <SelectorTema />
                </header>

                <main className="mx-auto max-w-6xl px-4 pb-6 sm:px-6">
                    {estado === 'inactivo' && (
                        <section className="mx-auto max-w-2xl pt-6 sm:pt-12">
                            <h1 className="text-4xl leading-[1.05] font-semibold tracking-[-0.03em] text-balance sm:text-5xl">
                                Descubre los acordes de cualquier canción
                            </h1>
                            <p className="mt-4 max-w-prose text-lg text-pretty text-muted-foreground">
                                Sube un archivo de audio y sigue los acordes
                                mientras suena. El análisis ocurre en tu
                                navegador: nada se sube a internet.
                            </p>
                            <ZonaCarga
                                alSeleccionar={(f) => analizar(f)}
                                className="mt-8"
                            />
                            <fieldset className="mt-6">
                                <legend className="text-sm font-medium">
                                    Suavizado
                                </legend>
                                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                                    {METODOS.map((m) => (
                                        <label
                                            key={m.valor}
                                            className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors has-checked:border-foreground/40 has-checked:bg-accent has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50"
                                        >
                                            <input
                                                type="radio"
                                                name="metodo"
                                                value={m.valor}
                                                checked={metodo === m.valor}
                                                onChange={() =>
                                                    setMetodo(m.valor)
                                                }
                                                className="mt-1 accent-current"
                                            />
                                            <span>
                                                <span className="block text-sm font-medium">
                                                    {m.titulo}
                                                </span>
                                                <span className="block text-sm text-muted-foreground">
                                                    {m.detalle}
                                                </span>
                                            </span>
                                        </label>
                                    ))}
                                </div>
                            </fieldset>
                        </section>
                    )}

                    {analizando && archivo && (
                        <div className="mx-auto max-w-2xl pt-6 sm:pt-12">
                            <ProgresoAnalisis
                                estado={estado}
                                progreso={analizador.progreso}
                                nombreArchivo={archivo.name}
                                alCancelar={empezarDeNuevo}
                            />
                        </div>
                    )}

                    {estado === 'error' && (
                        <div
                            role="alert"
                            className="mx-auto max-w-2xl rounded-2xl border border-destructive/40 p-6 sm:mt-12"
                        >
                            <h2 className="font-semibold">
                                No se pudo analizar el archivo
                            </h2>
                            <p className="mt-1 text-sm text-muted-foreground">
                                {analizador.error}
                            </p>
                            <Button
                                className="mt-4 h-11"
                                onClick={empezarDeNuevo}
                            >
                                Elegir otro archivo
                            </Button>
                        </div>
                    )}

                    {url && (
                        <audio
                            ref={reproductor.audioRef}
                            src={url}
                            preload="auto"
                            className="hidden"
                        />
                    )}

                    {estado === 'listo' && resultado && ritmo && archivo && (
                        <div className="mx-auto max-w-5xl space-y-6 pt-2 pb-24">
                            <section
                                aria-label="Reproductor"
                                className="overflow-hidden rounded-2xl border bg-card shadow-xs"
                            >
                                <div className="p-4 sm:p-6">
                                    <div className="flex items-start justify-between gap-4">
                                        <div className="min-w-0">
                                            <h1
                                                className="truncate text-xl font-semibold tracking-tight sm:text-2xl"
                                                title={archivo.name}
                                            >
                                                {tituloDeArchivo(archivo.name)}
                                            </h1>
                                            <p className="mt-1 text-sm text-muted-foreground">
                                                {ritmo.detectado
                                                    ? `${Math.round(ritmo.bpm)} BPM`
                                                    : 'Tempo no detectado'}
                                                {' · '}
                                                {ritmo.pulsosPorCompas}/4
                                                {' · '}
                                                {acordesDistintos} acordes
                                                {capo > 0 &&
                                                    ` · Capo en el traste ${capo}`}
                                            </p>
                                        </div>
                                        <Button
                                            variant="outline"
                                            className="h-11 shrink-0"
                                            onClick={empezarDeNuevo}
                                        >
                                            <RefreshCw aria-hidden />
                                            <span className="max-sm:sr-only">
                                                Otra canción
                                            </span>
                                        </Button>
                                    </div>

                                    <div
                                        ref={cabeceraRef}
                                        className="mt-5 flex items-center gap-2 sm:gap-3"
                                    >
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="size-11 shrink-0 rounded-full bg-muted hover:bg-accent"
                                            onClick={() =>
                                                reproductor.saltarA(0)
                                            }
                                            aria-label="Volver al inicio"
                                        >
                                            <SkipBack className="size-5" />
                                        </Button>
                                        <Button
                                            size="icon"
                                            className="size-14 shrink-0 rounded-full active:scale-95 motion-reduce:active:scale-100"
                                            onClick={reproductor.alternar}
                                            aria-label={
                                                reproductor.reproduciendo
                                                    ? 'Pausar'
                                                    : 'Reproducir'
                                            }
                                        >
                                            {reproductor.reproduciendo ? (
                                                <Pause className="size-6" />
                                            ) : (
                                                <Play className="ml-0.5 size-6" />
                                            )}
                                        </Button>
                                        <div className="ml-1 min-w-0 flex-1">
                                            <BarraProgreso
                                                tiempo={reproductor.tiempo}
                                                duracion={duracion}
                                                alSaltar={reproductor.saltarA}
                                                detalle={
                                                    actual
                                                        ? nombreAccesible(
                                                              actual.acorde,
                                                          )
                                                        : undefined
                                                }
                                            />
                                            <div className="flex justify-between text-sm text-muted-foreground tabular-nums">
                                                <span>
                                                    {formatearTiempo(
                                                        reproductor.tiempo,
                                                    )}
                                                </span>
                                                <span>
                                                    {formatearTiempo(duracion)}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <BarraHerramientas
                                    className="border-t"
                                    volumen={reproductor.volumen}
                                    alCambiarVolumen={
                                        reproductor.cambiarVolumen
                                    }
                                    velocidad={reproductor.velocidad}
                                    alCambiarVelocidad={
                                        reproductor.cambiarVelocidad
                                    }
                                    capo={capo}
                                    alCambiarCapo={setCapo}
                                    semitonos={semitonos}
                                    alCambiarSemitonos={setSemitonos}
                                    preferencia={preferencia}
                                    alCambiarPreferencia={setPreferencia}
                                    metodo={metodo}
                                    alCambiarMetodo={cambiarMetodo}
                                />

                                <CarrilPulsos
                                    className="border-t"
                                    celdas={celdas}
                                    pulsos={ritmo.pulsos}
                                    primerTiempoFuerte={
                                        ritmo.primerTiempoFuerte
                                    }
                                    pulsosPorCompas={ritmo.pulsosPorCompas}
                                    indiceActual={pulsoActual}
                                    seguir={reproductor.reproduciendo}
                                    alSaltar={reproductor.saltarA}
                                />
                            </section>

                            <section aria-label="Acordes de la canción">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div
                                        role="tablist"
                                        aria-label="Vista de acordes"
                                        className="inline-flex rounded-xl bg-muted p-1"
                                    >
                                        {PESTANAS.map((p) => (
                                            <button
                                                key={p.valor}
                                                type="button"
                                                role="tab"
                                                id={`pestana-${p.valor}`}
                                                aria-selected={
                                                    pestana === p.valor
                                                }
                                                aria-controls="panel-acordes"
                                                onClick={() =>
                                                    setPestana(p.valor)
                                                }
                                                className={cn(
                                                    'h-10 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:px-4',
                                                    pestana === p.valor &&
                                                        'bg-background text-foreground shadow-sm',
                                                )}
                                            >
                                                {p.titulo}
                                            </button>
                                        ))}
                                    </div>
                                    {pestana !== 'lista' && (
                                        <div
                                            role="group"
                                            aria-label="Tamaño"
                                            className="inline-flex overflow-hidden rounded-xl border"
                                        >
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setTamano((t) =>
                                                        Math.max(0, t - 1),
                                                    )
                                                }
                                                disabled={tamano === 0}
                                                aria-label="Más pequeño"
                                                className="h-11 w-12 text-sm font-medium outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-40"
                                            >
                                                A−
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setTamano((t) =>
                                                        Math.min(2, t + 1),
                                                    )
                                                }
                                                disabled={tamano === 2}
                                                aria-label="Más grande"
                                                className="h-11 w-12 border-l text-base font-medium outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-40"
                                            >
                                                A+
                                            </button>
                                        </div>
                                    )}
                                </div>

                                <div
                                    id="panel-acordes"
                                    role="tabpanel"
                                    aria-labelledby={`pestana-${pestana}`}
                                    className="mt-5"
                                >
                                    {pestana === 'diagramas' && (
                                        <PanelDiagramas
                                            segmentos={segmentos}
                                            acordeActual={
                                                actual && actual.acorde !== 'N'
                                                    ? actual.acorde
                                                    : null
                                            }
                                            tiempo={reproductor.tiempo}
                                            alSaltar={reproductor.saltarA}
                                            tamano={tamano}
                                        />
                                    )}
                                    {pestana === 'cuadricula' && (
                                        <CuadriculaCompases
                                            celdas={celdas}
                                            pulsos={ritmo.pulsos}
                                            primerTiempoFuerte={
                                                ritmo.primerTiempoFuerte
                                            }
                                            pulsosPorCompas={
                                                ritmo.pulsosPorCompas
                                            }
                                            indiceActual={pulsoActual}
                                            seguir={reproductor.reproduciendo}
                                            alSaltar={reproductor.saltarA}
                                            tamano={tamano}
                                        />
                                    )}
                                    {pestana === 'lista' && (
                                        <div className="max-w-md">
                                            <ListaAcordes
                                                segmentos={segmentos}
                                                indiceActual={indiceActual}
                                                alSaltar={reproductor.saltarA}
                                                seguir={
                                                    reproductor.reproduciendo
                                                }
                                            />
                                        </div>
                                    )}
                                </div>

                                <p className="mt-6 text-xs text-muted-foreground">
                                    {capo > 0 &&
                                        `Con capo en el traste ${capo}, los acordes y diagramas son las formas que tocas. `}
                                    Detección automática por análisis de la
                                    señal: espera aciertos de 60–75 % en
                                    pop/rock. Úsala como guía, no como
                                    partitura.
                                </p>
                            </section>

                            <MiniReproductor
                                visible={!cabeceraVisible}
                                reproduciendo={reproductor.reproduciendo}
                                alAlternar={reproductor.alternar}
                                tiempo={reproductor.tiempo}
                                duracion={duracion}
                                acordeActual={
                                    actual && actual.acorde !== 'N'
                                        ? actual.acorde
                                        : null
                                }
                                acordeSiguiente={siguiente?.acorde ?? null}
                            />
                        </div>
                    )}
                </main>
            </div>
        </>
    );
}
