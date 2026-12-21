import {
    calcularSimilitudes,
    clasificarVentanas,
    INDICE_SIN_ACORDE,
} from './clasificador';
import { calcularCromagrama } from './cromagrama';
import { generarPlantillas, TIPOS_FASE_1 } from './plantillas';
import { reducirTasa } from './remuestreo';
import { analizarRitmo } from './ritmo';
import { eliminarSegmentosCortos, unirSegmentos } from './segmentos';
import { filtroMediana, viterbi } from './suavizado';
import type { AlProgreso, OpcionesAnalisis, ResultadoAnalisis } from './tipos';

export const OPCIONES_POR_DEFECTO: OpcionesAnalisis = {
    tasaObjetivo: 22050,
    tamVentana: 4096,
    salto: 2048,
    tiposAcorde: TIPOS_FASE_1,
    // ~ -50 dBFS de RMS
    umbralEnergia: 0.003,
    umbralSimilitud: 0.55,
    metodoSuavizado: 'hmm',
    // ~0,5 s con salto de 2048 a 22 kHz (~93 ms por ventana)
    tamMediana: 5,
    probabilidadPermanencia: 0.97,
    duracionMinima: 0.3,
};

/** Fracción del progreso que ocupa el cálculo del cromagrama. */
const PESO_CROMAGRAMA = 0.75;
/** Fracción del progreso que ocupa la detección de pulsos (va al final). */
const PESO_RITMO = 0.15;

/**
 * Analiza una señal mono y devuelve los segmentos de acordes.
 * No depende del navegador: sirve igual en un Web Worker o en Node.
 */
export function analizarMuestras(
    muestras: Float32Array,
    tasaMuestreo: number,
    opcionesParciales: Partial<OpcionesAnalisis> = {},
    alProgreso?: AlProgreso,
): ResultadoAnalisis {
    const opciones: OpcionesAnalisis = {
        ...OPCIONES_POR_DEFECTO,
        ...opcionesParciales,
    };
    const reportar = (fraccion: number) => alProgreso?.(Math.min(1, fraccion));

    // Duración real (la reducción de tasa puede descartar unas muestras)
    const duracion = muestras.length / tasaMuestreo;

    // 0. Bajar a ~22 kHz: la mitad de trabajo y mejor resolución en graves
    const reducida = reducirTasa(muestras, tasaMuestreo, opciones.tasaObjetivo);

    // 1-2. Ventanas + cromagrama normalizado
    const cromagrama = calcularCromagrama(
        reducida.muestras,
        reducida.tasaMuestreo,
        opciones.tamVentana,
        opciones.salto,
        (f) => reportar(f * PESO_CROMAGRAMA),
    );

    // 3-4. Plantillas y similitud coseno
    const plantillas = generarPlantillas(opciones.tiposAcorde);
    const similitudes = calcularSimilitudes(cromagrama, plantillas);
    reportar(0.78);

    // 5. Suavizado
    let etiquetas: Int32Array;
    if (opciones.metodoSuavizado === 'hmm') {
        etiquetas = viterbi(similitudes, cromagrama.energias, opciones);
    } else {
        const base =
            opciones.metodoSuavizado === 'mediana'
                ? filtroMediana(similitudes, opciones.tamMediana)
                : similitudes;
        etiquetas = clasificarVentanas(
            base,
            cromagrama.energias,
            opciones.umbralEnergia,
            opciones.umbralSimilitud,
        ).etiquetas;
    }
    reportar(0.82);

    // La confianza siempre es la similitud original de la plantilla elegida
    const confianzas = new Float32Array(etiquetas.length);
    etiquetas.forEach((e, t) => {
        confianzas[t] = e === INDICE_SIN_ACORDE ? 0 : similitudes[t][e];
    });

    // 6. Segmentos
    const segmentos = eliminarSegmentosCortos(
        unirSegmentos(etiquetas, confianzas, plantillas, {
            ...cromagrama,
            duracion,
        }),
        opciones.duracionMinima,
    );
    reportar(0.85);

    // 7. Tempo y pulsos (los cambios de acorde ayudan a ubicar el compás)
    const ritmo = analizarRitmo(
        reducida.muestras,
        reducida.tasaMuestreo,
        segmentos,
        (f) => reportar(0.85 + f * PESO_RITMO),
    );
    // El último pulso no puede pasar de la duración real
    ritmo.pulsos = ritmo.pulsos.filter((t) => t < duracion);
    reportar(1);

    return { segmentos, ritmo, duracion, opciones };
}
