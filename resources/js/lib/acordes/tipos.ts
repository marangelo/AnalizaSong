/**
 * Tipos compartidos del detector de acordes.
 * Este módulo no depende de React ni del navegador.
 */

/** Etiqueta para las ventanas sin acorde (silencio, ruido, percusión). */
export const SIN_ACORDE = 'N';

/** Identificador de un tipo de acorde del registro de plantillas. */
export type IdTipoAcorde =
    | 'mayor'
    | 'menor'
    | '7'
    | 'maj7'
    | 'm7'
    | 'sus2'
    | 'sus4'
    | 'dim';

/** Definición de un tipo de acorde a partir de sus intervalos en semitonos. */
export interface TipoAcorde {
    id: IdTipoAcorde;
    /** Sufijo del cifrado americano: '' (C), 'm' (Cm), '7' (C7)... */
    sufijo: string;
    /** Intervalos desde la raíz, en semitonos (0 = raíz). */
    intervalos: readonly number[];
}

/** Plantilla concreta: un tipo de acorde sobre una raíz (0 = C ... 11 = B). */
export interface Plantilla {
    /** Nombre en cifrado americano, p. ej. 'C', 'F#m'. */
    nombre: string;
    raiz: number;
    tipo: IdTipoAcorde;
    /** Vector de 12 notas normalizado (norma L2 = 1). */
    vector: Float32Array;
}

/** Cromagrama de una señal: un vector de 12 notas por ventana. */
export interface Cromagrama {
    /** Vectores de 12 notas normalizados (norma L2 = 1, o ceros si no hay energía). */
    cromas: Float32Array[];
    /** Energía RMS de cada ventana (antes de normalizar). */
    energias: Float32Array;
    tasaMuestreo: number;
    tamVentana: number;
    salto: number;
    /** Duración total de la señal en segundos. */
    duracion: number;
}

export type MetodoSuavizado = 'mediana' | 'hmm' | 'ninguno';

/** Tramo de la canción con un mismo acorde. */
export interface Segmento {
    /** Nombre del acorde o 'N' si no hay acorde. */
    acorde: string;
    /** Segundos. */
    inicio: number;
    /** Segundos. */
    fin: number;
    /** Similitud coseno promedio del tramo (0 a 1). */
    confianza: number;
}

export interface OpcionesAnalisis {
    /**
     * La señal se reduce por un factor entero hasta quedar cerca de esta tasa
     * (Hz) antes de analizarla. 0 = no reducir.
     */
    tasaObjetivo: number;
    /** Tamaño de la ventana en muestras (potencia de 2). */
    tamVentana: number;
    /** Salto entre ventanas en muestras. */
    salto: number;
    /** Tipos de acorde a considerar. */
    tiposAcorde: readonly IdTipoAcorde[];
    /** Ventanas con RMS por debajo de este valor se marcan 'N'. */
    umbralEnergia: number;
    /** Ventanas cuya mejor similitud queda por debajo de este valor se marcan 'N'. */
    umbralSimilitud: number;
    metodoSuavizado: MetodoSuavizado;
    /** Ventanas del filtro de mediana (impar). */
    tamMediana: number;
    /** Probabilidad de que el HMM se quede en el mismo acorde de una ventana a otra. */
    probabilidadPermanencia: number;
    /** Segmentos más cortos que esto (segundos) se absorben en el vecino. 0 = no unir. */
    duracionMinima: number;
}

/** Tempo y pulsos de la canción (para la cuadrícula de compases). */
export interface Ritmo {
    /** Tempo en pulsos por minuto. */
    bpm: number;
    /** Tiempo de cada pulso en segundos; cubren la canción de 0 a la duración. */
    pulsos: number[];
    /** Pulsos por compás (4/4). */
    pulsosPorCompas: number;
    /** Índice (0 a pulsosPorCompas − 1) del primer pulso que abre un compás. */
    primerTiempoFuerte: number;
    /** false si no se encontró ritmo y los pulsos son una cuadrícula fija. */
    detectado: boolean;
}

export interface ResultadoAnalisis {
    segmentos: Segmento[];
    ritmo: Ritmo;
    duracion: number;
    opciones: OpcionesAnalisis;
}

/** Callback de progreso: fracción entre 0 y 1. */
export type AlProgreso = (fraccion: number) => void;
