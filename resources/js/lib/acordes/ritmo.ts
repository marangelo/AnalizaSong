import Meyda from 'meyda';
import { SIN_ACORDE } from './tipos';
import type { AlProgreso, Ritmo, Segmento } from './tipos';

/**
 * Detección de tempo y pulsos por DSP (sin IA):
 * 1. Envolvente de ataques: flujo espectral del espectro logarítmico.
 * 2. Tempo: autocorrelación de la envolvente con preferencia por ~120 BPM.
 * 3. Pulsos: rejilla de tempo constante alineada con los ataques.
 */

/** Envolvente de ataques muestreada a `cuadrosPorSegundo`. */
export interface EnvolventeAtaques {
    valores: Float32Array;
    cuadrosPorSegundo: number;
    /** Segundos que hay que sumar al cuadro 0 (centro de la primera ventana). */
    desfase: number;
}

const BPM_MINIMO = 50;
const BPM_MAXIMO = 220;
/** Tempo más probable a priori (centro de la preferencia). */
const BPM_CENTRO = 120;
/** Ancho de la preferencia de tempo, en octavas. */
const ANCHO_PREFERENCIA = 1;
const PULSOS_POR_COMPAS = 4;

/**
 * Flujo espectral: suma de los aumentos de energía (en escala logarítmica)
 * entre ventanas consecutivas. Sube en cada golpe o nota nueva.
 */
export function calcularEnvolventeAtaques(
    muestras: Float32Array,
    tasaMuestreo: number,
    tamVentana = 1024,
    salto = 256,
    alProgreso?: AlProgreso,
): EnvolventeAtaques {
    const meyda = Meyda as typeof Meyda;
    meyda.bufferSize = tamVentana;
    meyda.sampleRate = tasaMuestreo;
    meyda.windowingFunction = 'hanning';

    const total =
        muestras.length <= tamVentana
            ? 1
            : Math.floor((muestras.length - tamVentana) / salto) + 1;
    const flujo = new Float32Array(total);
    const ventana = new Float32Array(tamVentana);
    let anterior: Float32Array | null = null;

    for (let i = 0; i < total; i++) {
        ventana.fill(0);
        ventana.set(
            muestras.subarray(
                i * salto,
                Math.min(i * salto + tamVentana, muestras.length),
            ),
        );
        const espectro = Meyda.extract(['amplitudeSpectrum'], ventana)
            ?.amplitudeSpectrum as ArrayLike<number> | undefined;
        const actual = new Float32Array(tamVentana / 2);
        if (espectro) {
            for (let k = 0; k < actual.length; k++) {
                actual[k] = Math.log1p(100 * (Number(espectro[k]) || 0));
            }
        }
        if (anterior) {
            let suma = 0;
            for (let k = 0; k < actual.length; k++) {
                const diferencia = actual[k] - anterior[k];
                if (diferencia > 0) suma += diferencia;
            }
            flujo[i] = suma;
        }
        anterior = actual;
        if (alProgreso && (i % 256 === 0 || i === total - 1)) {
            alProgreso((i + 1) / total);
        }
    }

    const cuadrosPorSegundo = tasaMuestreo / salto;
    return {
        valores: normalizarEnvolvente(flujo, Math.round(cuadrosPorSegundo)),
        cuadrosPorSegundo,
        desfase: tamVentana / 2 / tasaMuestreo,
    };
}

/**
 * Resta la media local (quita la tendencia lenta), recorta lo negativo y
 * divide por la desviación estándar.
 */
function normalizarEnvolvente(
    flujo: Float32Array,
    anchoMedia: number,
): Float32Array {
    const n = flujo.length;
    const salida = new Float32Array(n);
    const acumulado = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) acumulado[i + 1] = acumulado[i] + flujo[i];
    const mitad = Math.max(1, Math.floor(anchoMedia / 2));
    for (let i = 0; i < n; i++) {
        const desde = Math.max(0, i - mitad);
        const hasta = Math.min(n, i + mitad + 1);
        const media = (acumulado[hasta] - acumulado[desde]) / (hasta - desde);
        salida[i] = Math.max(0, flujo[i] - media);
    }
    let sumaCuadrados = 0;
    for (let i = 0; i < n; i++) sumaCuadrados += salida[i] * salida[i];
    const desviacion = Math.sqrt(sumaCuadrados / Math.max(1, n));
    if (desviacion > 0) for (let i = 0; i < n; i++) salida[i] /= desviacion;
    return salida;
}

/**
 * Periodo del pulso en cuadros (con decimales) por autocorrelación,
 * ponderada para preferir tempos cercanos a 120 BPM. `null` si no hay ritmo.
 */
export function estimarPeriodo(envolvente: EnvolventeAtaques): number | null {
    const { valores, cuadrosPorSegundo: fps } = envolvente;
    const retrasoMinimo = Math.floor((60 * fps) / BPM_MAXIMO);
    const retrasoMaximo = Math.min(
        Math.ceil((60 * fps) / BPM_MINIMO),
        valores.length - 1,
    );
    if (retrasoMaximo <= retrasoMinimo + 2) return null;

    const retrasoCentro = (60 * fps) / BPM_CENTRO;
    const puntajes = new Float64Array(retrasoMaximo + 2);
    let mejor = -1;
    let mejorPuntaje = 0;
    for (let r = retrasoMinimo; r <= retrasoMaximo + 1; r++) {
        let suma = 0;
        for (let i = r; i < valores.length; i++)
            suma += valores[i] * valores[i - r];
        const correlacion = suma / (valores.length - r);
        const octavas = Math.log2(r / retrasoCentro) / ANCHO_PREFERENCIA;
        puntajes[r] = correlacion * Math.exp(-0.5 * octavas * octavas);
        if (r <= retrasoMaximo && puntajes[r] > mejorPuntaje) {
            mejorPuntaje = puntajes[r];
            mejor = r;
        }
    }
    if (mejor < 0) return null;

    // Interpolación parabólica para un periodo con decimales
    const a = puntajes[mejor - 1] ?? 0;
    const b = puntajes[mejor];
    const c = puntajes[mejor + 1] ?? 0;
    const denominador = a - 2 * b + c;
    const ajuste = denominador < 0 ? (0.5 * (a - c)) / denominador : 0;
    return mejor + Math.max(-0.5, Math.min(0.5, ajuste));
}

/**
 * Rejilla de tempo constante: prueba periodos cercanos al estimado (±3 %) y
 * todas las fases, y se queda con la rejilla cuyos puntos caen sobre más
 * ataques. Devuelve el periodo y la fase en cuadros.
 *
 * Es más simple y estable que seguir golpe a golpe: en música grabada con
 * tempo fijo (casi todo el pop/rock) los pulsos no "bailan".
 */
export function ajustarRejilla(
    valores: Float32Array,
    periodo: number,
): { periodo: number; fase: number } {
    const n = valores.length;
    // Suavizado leve: tolera ±1 cuadro (~12 ms) de imprecisión
    const suave = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        suave[i] =
            0.25 * (valores[i - 1] ?? 0) +
            0.5 * valores[i] +
            0.25 * (valores[i + 1] ?? 0);
    }
    const muestra = (x: number) => {
        const i = Math.floor(x);
        if (i < 0 || i + 1 >= n) return 0;
        const f = x - i;
        return suave[i] * (1 - f) + suave[i + 1] * f;
    };

    let mejor = { periodo, fase: 0 };
    let mejorPuntaje = -Infinity;
    for (let ajuste = -0.03; ajuste <= 0.03 + 1e-9; ajuste += 0.001) {
        const p = periodo * (1 + ajuste);
        for (let fase = 0; fase < p; fase += 0.25) {
            let suma = 0;
            let cuenta = 0;
            for (let x = fase; x < n; x += p) {
                suma += muestra(x);
                cuenta++;
            }
            const puntaje = cuenta ? suma / cuenta : 0;
            if (puntaje > mejorPuntaje) {
                mejorPuntaje = puntaje;
                mejor = { periodo: p, fase };
            }
        }
    }
    return mejor;
}

/**
 * Pulsos de una rejilla constante que cubren la canción de 0 a `duracion`
 * (segundos). `inicio` es cualquier pulso de la rejilla.
 */
export function pulsosDeRejilla(
    inicio: number,
    periodo: number,
    duracion: number,
): number[] {
    if (periodo <= 0) return [];
    let t = inicio - Math.floor(inicio / periodo) * periodo;
    // Un pulso que cae apenas antes del 0 (por redondeo) es el del inicio
    if (t - periodo > -periodo / 4) t -= periodo;
    const pulsos: number[] = [];
    for (; t < duracion; t += periodo) pulsos.push(Math.max(0, t));
    return pulsos;
}

/**
 * Primer tiempo fuerte: la posición del compás (0 a 3) donde más cambian
 * los acordes de una primera pasada, que suelen cambiar al empezar el compás.
 */
export function elegirTiempoFuerte(
    etiquetas: ArrayLike<number>,
    pulsosPorCompas = PULSOS_POR_COMPAS,
    sinAcorde = -1,
): number {
    const conteos = Array.from({ length: pulsosPorCompas }, () => 0);
    for (let i = 1; i < etiquetas.length; i++) {
        if (
            etiquetas[i] !== etiquetas[i - 1] &&
            etiquetas[i] !== sinAcorde &&
            etiquetas[i - 1] !== sinAcorde
        ) {
            conteos[i % pulsosPorCompas]++;
        }
    }
    let mejor = 0;
    for (let k = 1; k < pulsosPorCompas; k++) {
        if (conteos[k] > conteos[mejor]) mejor = k;
    }
    return mejor;
}

/** Tempo por defecto cuando no se detecta ritmo (p. ej. sin percusión). */
const BPM_RESPALDO = 120;

/**
 * Tempo y pulsos de una señal mono con una rejilla constante. Si no
 * encuentra ritmo usa 120 BPM (`detectado: false`). El primer tiempo fuerte
 * lo fija después el analizador, con los acordes.
 */
export function analizarRitmo(
    muestras: Float32Array,
    tasaMuestreo: number,
    alProgreso?: AlProgreso,
): Ritmo {
    const duracion = muestras.length / tasaMuestreo;
    const envolvente = calcularEnvolventeAtaques(
        muestras,
        tasaMuestreo,
        1024,
        256,
        alProgreso,
    );
    const fps = envolvente.cuadrosPorSegundo;
    const estimado = estimarPeriodo(envolvente);

    let periodo = 60 / BPM_RESPALDO;
    let inicio = 0;
    let detectado = false;
    if (estimado) {
        const rejilla = ajustarRejilla(envolvente.valores, estimado);
        periodo = rejilla.periodo / fps;
        inicio = rejilla.fase / fps + envolvente.desfase;
        detectado = true;
    }

    return {
        bpm: Math.round((60 / periodo) * 10) / 10,
        pulsos: pulsosDeRejilla(inicio, periodo, duracion),
        pulsosPorCompas: PULSOS_POR_COMPAS,
        primerTiempoFuerte: 0,
        detectado,
    };
}

/**
 * Acorde de cada pulso: el que más tiempo suena entre ese pulso y el
 * siguiente. Sirve para dibujar la cuadrícula de compases.
 */
export function acordesPorPulso(
    segmentos: readonly Segmento[],
    pulsos: readonly number[],
    duracion: number,
): string[] {
    const resultado: string[] = [];
    let s = 0;
    for (let i = 0; i < pulsos.length; i++) {
        const inicio = pulsos[i];
        const fin = i + 1 < pulsos.length ? pulsos[i + 1] : duracion;
        while (s < segmentos.length - 1 && segmentos[s].fin <= inicio) s++;
        const duraciones = new Map<string, number>();
        for (
            let k = s;
            k < segmentos.length && segmentos[k].inicio < fin;
            k++
        ) {
            const solape =
                Math.min(fin, segmentos[k].fin) -
                Math.max(inicio, segmentos[k].inicio);
            if (solape > 0) {
                duraciones.set(
                    segmentos[k].acorde,
                    (duraciones.get(segmentos[k].acorde) ?? 0) + solape,
                );
            }
        }
        let mejor = SIN_ACORDE;
        let mayor = 0;
        for (const [acorde, d] of duraciones) {
            if (d > mayor) {
                mayor = d;
                mejor = acorde;
            }
        }
        resultado.push(mejor);
    }
    return resultado;
}
