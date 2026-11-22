import { useCallback, useEffect, useRef, useState } from 'react';
import { AnalisisCancelado, analizarArchivo } from '@/lib/acordes';
import type { OpcionesAnalisis, ResultadoAnalisis } from '@/lib/acordes';

export type EstadoAnalisis =
    | 'inactivo'
    | 'decodificando'
    | 'analizando'
    | 'listo'
    | 'error';

export interface UseAnalizadorAcordes {
    estado: EstadoAnalisis;
    /** Progreso de 0 a 100. */
    progreso: number;
    resultado: ResultadoAnalisis | null;
    error: string | null;
    analizar: (
        archivo: File,
        opciones?: Partial<OpcionesAnalisis>,
    ) => Promise<void>;
    cancelar: () => void;
    reiniciar: () => void;
}

/**
 * Decodifica un archivo de audio y lo analiza en un Web Worker, exponiendo
 * el estado y el progreso para la interfaz.
 */
export function useAnalizadorAcordes(): UseAnalizadorAcordes {
    const [estado, setEstado] = useState<EstadoAnalisis>('inactivo');
    const [progreso, setProgreso] = useState(0);
    const [resultado, setResultado] = useState<ResultadoAnalisis | null>(null);
    const [error, setError] = useState<string | null>(null);
    const controlador = useRef<AbortController | null>(null);

    const cancelar = useCallback(() => {
        controlador.current?.abort();
        controlador.current = null;
    }, []);

    const reiniciar = useCallback(() => {
        cancelar();
        setEstado('inactivo');
        setProgreso(0);
        setResultado(null);
        setError(null);
    }, [cancelar]);

    const analizar = useCallback(
        async (archivo: File, opciones?: Partial<OpcionesAnalisis>) => {
            cancelar();
            const actual = new AbortController();
            controlador.current = actual;

            setEstado('decodificando');
            setProgreso(0);
            setResultado(null);
            setError(null);

            try {
                const datos = await analizarArchivo(archivo, {
                    opciones,
                    senal: actual.signal,
                    alProgreso: (fraccion, etapa) => {
                        if (actual.signal.aborted) return;
                        setEstado(etapa);
                        setProgreso(Math.round(fraccion * 100));
                    },
                });
                if (actual.signal.aborted) return;
                setResultado(datos);
                setProgreso(100);
                setEstado('listo');
            } catch (e) {
                if (e instanceof AnalisisCancelado || actual.signal.aborted) {
                    setEstado('inactivo');
                    setProgreso(0);
                    return;
                }
                setError(
                    e instanceof DOMException && e.name === 'EncodingError'
                        ? 'No se pudo leer el archivo. Prueba con MP3, WAV u OGG.'
                        : e instanceof Error
                          ? e.message
                          : 'Error desconocido al analizar el audio.',
                );
                setEstado('error');
            } finally {
                if (controlador.current === actual) controlador.current = null;
            }
        },
        [cancelar],
    );

    // Termina el worker si el componente se desmonta a mitad del análisis
    useEffect(() => cancelar, [cancelar]);

    return {
        estado,
        progreso,
        resultado,
        error,
        analizar,
        cancelar,
        reiniciar,
    };
}
