import type { Cromagrama, Plantilla } from './tipos';

/** Índice reservado para "sin acorde" en las secuencias de etiquetas. */
export const INDICE_SIN_ACORDE = -1;

export function similitudCoseno(a: Float32Array, b: Float32Array): number {
    let producto = 0;
    let normaA = 0;
    let normaB = 0;
    for (let i = 0; i < a.length; i++) {
        producto += a[i] * b[i];
        normaA += a[i] * a[i];
        normaB += b[i] * b[i];
    }
    if (normaA === 0 || normaB === 0) return 0;
    return producto / Math.sqrt(normaA * normaB);
}

/**
 * Matriz de similitudes: `resultado[t][k]` es la similitud coseno de la
 * ventana `t` con la plantilla `k`.
 */
export function calcularSimilitudes(
    cromagrama: Cromagrama,
    plantillas: readonly Plantilla[],
): Float32Array[] {
    return cromagrama.cromas.map((croma) => {
        const fila = new Float32Array(plantillas.length);
        for (let k = 0; k < plantillas.length; k++) {
            fila[k] = similitudCoseno(croma, plantillas[k].vector);
        }
        return fila;
    });
}

export interface Clasificacion {
    /** Índice de plantilla por ventana, o INDICE_SIN_ACORDE. */
    etiquetas: Int32Array;
    /** Similitud de la plantilla elegida por ventana (0 si es 'N'). */
    confianzas: Float32Array;
}

/**
 * Elige la plantilla más parecida en cada ventana. Si la energía o la
 * similitud son muy bajas, marca la ventana como "sin acorde".
 */
export function clasificarVentanas(
    similitudes: readonly Float32Array[],
    energias: Float32Array,
    umbralEnergia: number,
    umbralSimilitud: number,
): Clasificacion {
    const etiquetas = new Int32Array(similitudes.length);
    const confianzas = new Float32Array(similitudes.length);

    similitudes.forEach((fila, t) => {
        let mejor = INDICE_SIN_ACORDE;
        let mejorValor = -Infinity;
        for (let k = 0; k < fila.length; k++) {
            if (fila[k] > mejorValor) {
                mejorValor = fila[k];
                mejor = k;
            }
        }
        if (energias[t] < umbralEnergia || mejorValor < umbralSimilitud) {
            etiquetas[t] = INDICE_SIN_ACORDE;
            confianzas[t] = 0;
        } else {
            etiquetas[t] = mejor;
            confianzas[t] = mejorValor;
        }
    });

    return { etiquetas, confianzas };
}
