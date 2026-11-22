import { decodificarAudio } from './audio';
import type { MensajeAnalizar, MensajeWorker } from './mensajes';
import type { AlProgreso, OpcionesAnalisis, ResultadoAnalisis } from './tipos';

export type EtapaAnalisis = 'decodificando' | 'analizando';

export interface OpcionesCliente {
    opciones?: Partial<OpcionesAnalisis>;
    /** Progreso global de 0 a 1 (la decodificación cuenta como el primer 10 %). */
    alProgreso?: (fraccion: number, etapa: EtapaAnalisis) => void;
    senal?: AbortSignal;
}

/** Fracción del progreso que se asigna a decodificar el archivo. */
const PESO_DECODIFICACION = 0.1;

function crearWorker(): Worker {
    return new Worker(new URL('./analizador.worker.ts', import.meta.url), {
        type: 'module',
    });
}

export class AnalisisCancelado extends Error {
    constructor() {
        super('Análisis cancelado');
        this.name = 'AnalisisCancelado';
    }
}

/**
 * Envía las muestras a un worker nuevo y resuelve con el resultado.
 * Cancelar (AbortSignal) termina el worker de inmediato.
 */
export function analizarEnWorker(
    muestras: Float32Array,
    tasaMuestreo: number,
    opciones?: Partial<OpcionesAnalisis>,
    alProgreso?: AlProgreso,
    senal?: AbortSignal,
): Promise<ResultadoAnalisis> {
    return new Promise((resolver, rechazar) => {
        if (senal?.aborted) {
            rechazar(new AnalisisCancelado());
            return;
        }

        const worker = crearWorker();
        const id = Date.now();
        const terminar = () => {
            worker.terminate();
            senal?.removeEventListener('abort', alCancelar);
        };
        const alCancelar = () => {
            terminar();
            rechazar(new AnalisisCancelado());
        };
        senal?.addEventListener('abort', alCancelar, { once: true });

        worker.addEventListener(
            'message',
            (evento: MessageEvent<MensajeWorker>) => {
                const mensaje = evento.data;
                if (mensaje.id !== id) return;
                if (mensaje.tipo === 'progreso') {
                    alProgreso?.(mensaje.fraccion);
                } else if (mensaje.tipo === 'resultado') {
                    terminar();
                    resolver(mensaje.resultado);
                } else {
                    terminar();
                    rechazar(new Error(mensaje.mensaje));
                }
            },
        );
        worker.addEventListener('error', (evento) => {
            terminar();
            rechazar(
                new Error(
                    evento.message || 'Error en el worker del analizador',
                ),
            );
        });

        const mensaje: MensajeAnalizar = {
            tipo: 'analizar',
            id,
            muestras,
            tasaMuestreo,
            opciones,
        };
        // Transfiere el buffer en lugar de copiarlo (puede pesar decenas de MB)
        worker.postMessage(mensaje, [muestras.buffer]);
    });
}

/**
 * Flujo completo para un archivo: decodificar en el hilo principal
 * (AudioContext no existe en los workers) y analizar en el worker.
 */
export async function analizarArchivo(
    archivo: Blob,
    { opciones, alProgreso, senal }: OpcionesCliente = {},
): Promise<ResultadoAnalisis> {
    alProgreso?.(0, 'decodificando');
    const audio = await decodificarAudio(archivo);
    if (senal?.aborted) throw new AnalisisCancelado();
    alProgreso?.(PESO_DECODIFICACION, 'analizando');

    return analizarEnWorker(
        audio.muestras,
        audio.tasaMuestreo,
        opciones,
        (f) =>
            alProgreso?.(
                PESO_DECODIFICACION + f * (1 - PESO_DECODIFICACION),
                'analizando',
            ),
        senal,
    );
}
