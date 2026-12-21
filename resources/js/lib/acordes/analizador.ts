import {
    calcularSimilitudes,
    clasificarVentanas,
    INDICE_SIN_ACORDE,
} from './clasificador';
import { calcularCromagrama } from './cromagrama';
import { generarPlantillas, TIPOS_FASE_1 } from './plantillas';
import { reducirTasa } from './remuestreo';
import { analizarRitmo, elegirTiempoFuerte } from './ritmo';
import { eliminarSegmentosCortos } from './segmentos';
import {
    cromagramaPorPulso,
    permanenciasPorCompas,
    segmentosDePulsos,
} from './sincronizar';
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
const PESO_CROMAGRAMA = 0.7;
/** Fracción del progreso que ocupa la detección de pulsos. */
const PESO_RITMO = 0.2;

/**
 * Analiza una señal mono y devuelve los acordes y el ritmo.
 * No depende del navegador: sirve igual en un Web Worker o en Node.
 *
 * Los acordes se eligen por pulso (no por ventana): primero se ubica la
 * rejilla del tempo y luego se decide un acorde por pulso, así los cambios
 * caen siempre a tiempo con la música.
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

    // 3. Tempo y rejilla de pulsos
    const ritmo = analizarRitmo(reducida.muestras, reducida.tasaMuestreo, (f) =>
        reportar(PESO_CROMAGRAMA + f * PESO_RITMO),
    );
    ritmo.pulsos = ritmo.pulsos.filter((t) => t < duracion);

    // 4. Un vector de 12 notas por pulso y su similitud con las plantillas
    const porPulso = cromagramaPorPulso(cromagrama, ritmo.pulsos, duracion);
    const plantillas = generarPlantillas(opciones.tiposAcorde);
    const similitudes = calcularSimilitudes(porPulso, plantillas);
    const hmm = {
        umbralSimilitud: opciones.umbralSimilitud,
        umbralEnergia: opciones.umbralEnergia,
    };

    // 5. Compás: una primera pasada ubica dónde suelen cambiar los acordes
    ritmo.primerTiempoFuerte = elegirTiempoFuerte(
        viterbi(similitudes, porPulso.energias, {
            ...hmm,
            probabilidadPermanencia: 0.8,
        }),
        ritmo.pulsosPorCompas,
        INDICE_SIN_ACORDE,
    );
    reportar(0.94);

    // 6. Suavizado
    let etiquetas: Int32Array;
    if (opciones.metodoSuavizado === 'hmm') {
        // Cambiar de acorde cuesta menos al empezar el compás
        etiquetas = viterbi(similitudes, porPulso.energias, {
            ...hmm,
            probabilidadPermanencia: opciones.probabilidadPermanencia,
            permanenciaPorPaso: permanenciasPorCompas(
                similitudes.length,
                ritmo.primerTiempoFuerte,
                ritmo.pulsosPorCompas,
            ),
        });
    } else {
        const base =
            opciones.metodoSuavizado === 'mediana'
                ? filtroMediana(similitudes, 3)
                : similitudes;
        etiquetas = clasificarVentanas(
            base,
            porPulso.energias,
            opciones.umbralEnergia,
            opciones.umbralSimilitud,
        ).etiquetas;
    }

    // La confianza siempre es la similitud original de la plantilla elegida
    const confianzas = new Float32Array(etiquetas.length);
    etiquetas.forEach((e, t) => {
        confianzas[t] = e === INDICE_SIN_ACORDE ? 0 : similitudes[t][e];
    });

    // 7. Segmentos con inicio y fin sobre los pulsos
    const segmentos = eliminarSegmentosCortos(
        segmentosDePulsos(
            etiquetas,
            confianzas,
            plantillas,
            ritmo.pulsos,
            duracion,
            INDICE_SIN_ACORDE,
        ),
        opciones.duracionMinima,
    );
    reportar(1);

    return { segmentos, ritmo, duracion, opciones };
}
