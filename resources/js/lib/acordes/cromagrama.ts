import Meyda from 'meyda';
import { normalizarL2 } from './plantillas';
import type { AlProgreso, Cromagrama } from './tipos';

/** Estado interno de Meyda que no aparece en sus tipos públicos. */
type MeydaInterno = typeof Meyda & { chromaFilterBank?: unknown };

/** Cada cuántas ventanas se reporta el progreso. */
const PASO_PROGRESO = 64;

/**
 * Divide la señal en ventanas, aplica la ventana Hann y calcula el
 * cromagrama de 12 notas de cada una con Meyda.
 *
 * @param muestras Señal mono.
 * @param tasaMuestreo Frecuencia de muestreo en Hz.
 */
export function calcularCromagrama(
    muestras: Float32Array,
    tasaMuestreo: number,
    tamVentana = 4096,
    salto = 2048,
    alProgreso?: AlProgreso,
): Cromagrama {
    if ((tamVentana & (tamVentana - 1)) !== 0) {
        throw new Error('El tamaño de ventana debe ser potencia de 2');
    }
    if (salto <= 0) throw new Error('El salto debe ser mayor que 0');

    const meyda = Meyda as MeydaInterno;
    meyda.bufferSize = tamVentana;
    meyda.sampleRate = tasaMuestreo;
    meyda.windowingFunction = 'hanning';
    meyda.chromaBands = 12;
    // Meyda solo recalcula el banco de filtros si cambia el número de bandas:
    // lo forzamos para que use la tasa de muestreo de este archivo.
    meyda.chromaFilterBank = undefined;

    const totalVentanas =
        muestras.length <= tamVentana
            ? 1
            : Math.ceil((muestras.length - tamVentana) / salto) + 1;

    const cromas: Float32Array[] = Array.from({ length: totalVentanas });
    const energias = new Float32Array(totalVentanas);
    const ventana = new Float32Array(tamVentana);

    for (let i = 0; i < totalVentanas; i++) {
        const inicio = i * salto;
        // Copia con relleno de ceros al final de la señal
        ventana.fill(0);
        ventana.set(
            muestras.subarray(
                inicio,
                Math.min(inicio + tamVentana, muestras.length),
            ),
        );

        let suma = 0;
        for (let j = 0; j < tamVentana; j++) suma += ventana[j] * ventana[j];
        energias[i] = Math.sqrt(suma / tamVentana);

        const croma = new Float32Array(12);
        if (energias[i] > 0) {
            // Con un arreglo de características Meyda devuelve { chroma };
            // con un texto devolvería el arreglo directamente.
            const caracteristicas = Meyda.extract(['chroma'], ventana);
            const valores = caracteristicas?.chroma;
            if (valores) {
                for (let n = 0; n < 12; n++) croma[n] = Number(valores[n]) || 0;
            }
        }
        normalizarL2(croma);
        cromas[i] = croma;

        if (
            alProgreso &&
            (i % PASO_PROGRESO === 0 || i === totalVentanas - 1)
        ) {
            alProgreso((i + 1) / totalVentanas);
        }
    }

    return {
        cromas,
        energias,
        tasaMuestreo,
        tamVentana,
        salto,
        duracion: muestras.length / tasaMuestreo,
    };
}
