import { Head } from '@inertiajs/react';
import { AudioLines, RefreshCw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AcordeActual } from '@/components/analizador/acorde-actual';
import { BarraReproductor } from '@/components/analizador/barra-reproductor';
import {
    CarrilAcordes,
    LineaTiempo,
} from '@/components/analizador/linea-tiempo';
import { ListaAcordes } from '@/components/analizador/lista-acordes';
import { ProgresoAnalisis } from '@/components/analizador/progreso-analisis';
import { SelectorTransposicion } from '@/components/analizador/selector-transposicion';
import {
    indiceSegmento,
    siguienteAcorde,
} from '@/components/analizador/utilidades';
import { ZonaCarga } from '@/components/analizador/zona-carga';
import { SelectorTema } from '@/components/analizador/selector-tema';
import { Button } from '@/components/ui/button';
import { useAnalizadorAcordes } from '@/hooks/use-analizador-acordes';
import { useReproductor } from '@/hooks/use-reproductor';
import { transponerSegmentos } from '@/lib/acordes';
import type { MetodoSuavizado, PreferenciaAlteracion } from '@/lib/acordes';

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
                ? transponerSegmentos(
                      resultado.segmentos,
                      semitonos,
                      preferencia,
                  )
                : [],
        [resultado, semitonos, preferencia],
    );
    const duracion = reproductor.duracion || resultado?.duracion || 0;
    const indiceActual = indiceSegmento(segmentos, reproductor.tiempo);
    const actual = segmentos[indiceActual] ?? null;
    const siguiente = siguienteAcorde(segmentos, indiceActual);

    const analizar = (nuevo: File, metodoElegido = metodo) => {
        setArchivo(nuevo);
        setSemitonos(0);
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

                    {estado === 'listo' && resultado && archivo && (
                        <div className="grid gap-6 pt-2 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8">
                            <div className="min-w-0 space-y-5">
                                <div className="flex items-center justify-between gap-3">
                                    <h1
                                        className="min-w-0 truncate text-lg font-semibold tracking-tight"
                                        title={archivo.name}
                                    >
                                        {archivo.name}
                                    </h1>
                                    <Button
                                        variant="outline"
                                        className="h-11 shrink-0"
                                        onClick={empezarDeNuevo}
                                    >
                                        <RefreshCw aria-hidden /> Otra canción
                                    </Button>
                                </div>

                                <AcordeActual
                                    actual={actual}
                                    siguiente={siguiente}
                                    tiempo={reproductor.tiempo}
                                />

                                <CarrilAcordes
                                    segmentos={segmentos}
                                    duracion={duracion}
                                    tiempo={reproductor.tiempo}
                                    indiceActual={indiceActual}
                                    alSaltar={reproductor.saltarA}
                                />

                                <div className="flex flex-wrap items-end justify-between gap-4">
                                    <SelectorTransposicion
                                        semitonos={semitonos}
                                        alCambiar={setSemitonos}
                                        preferencia={preferencia}
                                        alCambiarPreferencia={setPreferencia}
                                    />
                                    <label className="flex flex-col gap-1 text-sm">
                                        <span className="text-muted-foreground">
                                            Suavizado
                                        </span>
                                        <select
                                            value={metodo}
                                            onChange={(e) =>
                                                cambiarMetodo(
                                                    e.target
                                                        .value as MetodoSuavizado,
                                                )
                                            }
                                            className="h-11 rounded-md border bg-background px-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                                        >
                                            {METODOS.map((m) => (
                                                <option
                                                    key={m.valor}
                                                    value={m.valor}
                                                >
                                                    {m.titulo}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                </div>

                                <BarraReproductor
                                    reproduciendo={reproductor.reproduciendo}
                                    tiempo={reproductor.tiempo}
                                    duracion={duracion}
                                    alAlternar={reproductor.alternar}
                                    alAdelantar={reproductor.adelantar}
                                >
                                    <LineaTiempo
                                        segmentos={segmentos}
                                        duracion={duracion}
                                        tiempo={reproductor.tiempo}
                                        indiceActual={indiceActual}
                                        alSaltar={reproductor.saltarA}
                                    />
                                </BarraReproductor>
                            </div>

                            <aside
                                aria-labelledby="titulo-lista"
                                className="lg:sticky lg:top-4 lg:self-start"
                            >
                                <h2
                                    id="titulo-lista"
                                    className="mb-2 text-sm font-medium text-muted-foreground"
                                >
                                    Acordes (
                                    {
                                        segmentos.filter(
                                            (s) => s.acorde !== 'N',
                                        ).length
                                    }
                                    )
                                </h2>
                                <ListaAcordes
                                    segmentos={segmentos}
                                    indiceActual={indiceActual}
                                    alSaltar={reproductor.saltarA}
                                    seguir={reproductor.reproduciendo}
                                />
                                <p className="mt-3 text-xs text-muted-foreground">
                                    Detección automática por análisis de la
                                    señal: espera aciertos de 60–75 % en
                                    pop/rock. Úsala como guía, no como
                                    partitura.
                                </p>
                            </aside>
                        </div>
                    )}
                </main>
            </div>
        </>
    );
}
