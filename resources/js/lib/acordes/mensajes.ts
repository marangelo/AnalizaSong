import { analizarMuestras } from './analizador';
import type { OpcionesAnalisis, ResultadoAnalisis } from './tipos';

/** Hilo principal → worker. */
export interface MensajeAnalizar {
    tipo: 'analizar';
    id: number;
    muestras: Float32Array;
    tasaMuestreo: number;
    opciones?: Partial<OpcionesAnalisis>;
}

/** Worker → hilo principal. */
export type MensajeWorker =
    | { tipo: 'progreso'; id: number; fraccion: number }
    | { tipo: 'resultado'; id: number; resultado: ResultadoAnalisis }
    | { tipo: 'error'; id: number; mensaje: string };

/** Solo se envía progreso cuando avanza al menos esto (evita saturar el canal). */
const PASO_MINIMO_PROGRESO = 0.01;

/**
 * Lógica del worker, separada de `self` para poder probarla sin un worker real.
 */
export function procesarMensaje(
    mensaje: MensajeAnalizar,
    enviar: (respuesta: MensajeWorker) => void,
): void {
    const { id } = mensaje;
    if (mensaje.tipo !== 'analizar') {
        enviar({ tipo: 'error', id, mensaje: 'Mensaje desconocido' });
        return;
    }

    let ultimo = -1;
    try {
        const resultado = analizarMuestras(
            mensaje.muestras,
            mensaje.tasaMuestreo,
            mensaje.opciones,
            (fraccion) => {
                if (
                    fraccion - ultimo >= PASO_MINIMO_PROGRESO ||
                    fraccion === 1
                ) {
                    ultimo = fraccion;
                    enviar({ tipo: 'progreso', id, fraccion });
                }
            },
        );
        enviar({ tipo: 'resultado', id, resultado });
    } catch (error) {
        enviar({
            tipo: 'error',
            id,
            mensaje: error instanceof Error ? error.message : String(error),
        });
    }
}
