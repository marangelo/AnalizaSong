import { INDICE_SIN_ACORDE } from './clasificador';

/** Mediana de un arreglo pequeño (lo ordena en el sitio). */
function mediana(valores: Float32Array): number {
    valores.sort();
    const mitad = valores.length >> 1;
    return valores.length % 2
        ? valores[mitad]
        : (valores[mitad - 1] + valores[mitad]) / 2;
}

/**
 * Filtro de mediana sobre la secuencia de similitudes.
 *
 * Un acorde es una categoría y no tiene "mediana", así que el filtro se
 * aplica a la similitud de cada plantilla a lo largo del tiempo; después se
 * vuelve a elegir la mejor plantilla por ventana. Así un acorde que aparece
 * en una o dos ventanas sueltas (ruido) no supera al acorde que lo rodea.
 *
 * @param tam Número de ventanas del filtro (se fuerza a impar).
 */
export function filtroMediana(
    similitudes: readonly Float32Array[],
    tam: number,
): Float32Array[] {
    const total = similitudes.length;
    if (total === 0) return [];
    const ancho = Math.max(1, tam | 1);
    const radio = ancho >> 1;
    const columnas = similitudes[0].length;
    const salida = similitudes.map(() => new Float32Array(columnas));
    const buffer = new Float32Array(ancho);

    for (let k = 0; k < columnas; k++) {
        for (let t = 0; t < total; t++) {
            const desde = Math.max(0, t - radio);
            const hasta = Math.min(total - 1, t + radio);
            const vista = buffer.subarray(0, hasta - desde + 1);
            for (let i = desde; i <= hasta; i++)
                vista[i - desde] = similitudes[i][k];
            salida[t][k] = mediana(vista);
        }
    }
    return salida;
}

export interface OpcionesHmm {
    /** Probabilidad de quedarse en el mismo estado entre ventanas (0 a 1). */
    probabilidadPermanencia: number;
    /** Similitud con la que el estado "sin acorde" compite con las plantillas. */
    umbralSimilitud: number;
    /** Ventanas con energía menor se fuerzan a "sin acorde". */
    umbralEnergia: number;
    /** Qué tan "picuda" es la emisión: mayor = confía más en la similitud. */
    temperatura?: number;
    /**
     * Permanencia propia de cada paso (para llegar al paso t). Con pulsos
     * permite que cambiar de acorde cueste menos al empezar el compás.
     */
    permanenciaPorPaso?: ArrayLike<number>;
}

/**
 * Decodificación de Viterbi sobre un HMM cuyos estados son las plantillas
 * más el estado "sin acorde" (N).
 *
 * - Emisión: log p(o_t | s) ∝ temperatura · similitud(t, s). El estado N
 *   emite con la similitud del umbral (o domina si la ventana está en silencio).
 * - Transición: `probabilidadPermanencia` en la diagonal y el resto repartido
 *   por igual, lo que favorece quedarse en el mismo acorde.
 *
 * Como las transiciones fuera de la diagonal son uniformes, el mejor
 * predecesor de cada estado es él mismo o el mejor estado anterior: O(T·S).
 *
 * @returns Índice de plantilla por ventana, o INDICE_SIN_ACORDE.
 */
export function viterbi(
    similitudes: readonly Float32Array[],
    energias: Float32Array,
    opciones: OpcionesHmm,
): Int32Array {
    const total = similitudes.length;
    const resultado = new Int32Array(total);
    if (total === 0) return resultado;

    const plantillas = similitudes[0].length;
    const estados = plantillas + 1; // el último estado es N
    const estadoN = plantillas;
    const temperatura = opciones.temperatura ?? 25;
    const costos = (p: number) => {
        const permanencia = Math.min(Math.max(p, 1e-6), 1 - 1e-6);
        return [
            Math.log(permanencia),
            Math.log((1 - permanencia) / (estados - 1)),
        ];
    };
    let [logQuedarse, logCambiar] = costos(opciones.probabilidadPermanencia);

    const emision = (t: number, s: number): number => {
        const silencio = energias[t] < opciones.umbralEnergia;
        if (s === estadoN)
            return silencio ? 0 : temperatura * opciones.umbralSimilitud;
        return silencio ? -1e6 : temperatura * similitudes[t][s];
    };

    let previo = new Float64Array(estados);
    let actual = new Float64Array(estados);
    const retroceso: Int32Array[] = Array.from({ length: total });

    // Probabilidad inicial uniforme (constante, se omite)
    for (let s = 0; s < estados; s++) previo[s] = emision(0, s);
    retroceso[0] = new Int32Array(estados).fill(-1);

    for (let t = 1; t < total; t++) {
        if (opciones.permanenciaPorPaso) {
            [logQuedarse, logCambiar] = costos(opciones.permanenciaPorPaso[t]);
        }
        let mejorPrevio = 0;
        for (let s = 1; s < estados; s++)
            if (previo[s] > previo[mejorPrevio]) mejorPrevio = s;

        const punteros = new Int32Array(estados);
        for (let s = 0; s < estados; s++) {
            const quedarse = previo[s] + logQuedarse;
            const cambiar = previo[mejorPrevio] + logCambiar;
            if (quedarse >= cambiar || mejorPrevio === s) {
                actual[s] = quedarse + emision(t, s);
                punteros[s] = s;
            } else {
                actual[s] = cambiar + emision(t, s);
                punteros[s] = mejorPrevio;
            }
        }
        retroceso[t] = punteros;
        [previo, actual] = [actual, previo];
    }

    let estado = 0;
    for (let s = 1; s < estados; s++)
        if (previo[s] > previo[estado]) estado = s;
    for (let t = total - 1; t >= 0; t--) {
        resultado[t] = estado === estadoN ? INDICE_SIN_ACORDE : estado;
        if (t > 0) estado = retroceso[t][estado];
    }
    return resultado;
}
