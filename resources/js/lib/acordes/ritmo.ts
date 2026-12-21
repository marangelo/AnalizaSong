import Meyda from 'meyda';
import { SIN_ACORDE } from './tipos';
import type { AlProgreso, Ritmo, Segmento } from './tipos';

/**
 * Detección de tempo y pulsos por DSP (sin IA):
 * 1. Envolvente de ataques: flujo espectral del espectro logarítmico.
 * 2. Tempo: autocorrelación de la envolvente con preferencia por ~120 BPM.
 * 3. Pulsos: programación dinámica que busca ataques fuertes separados por
 *    el periodo del tempo (método de Ellis, 2007).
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
/** Cuánto castiga la DP que dos pulsos se alejen del periodo. */
const RIGIDEZ = 100;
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
 * Programación dinámica de Ellis: cada cuadro acumula su fuerza de ataque más
 * el mejor pulso anterior, castigado si la distancia se aleja del periodo.
 * Devuelve los índices de cuadro de los pulsos.
 */
export function seguirPulsos(valores: Float32Array, periodo: number): number[] {
    const n = valores.length;
    if (n === 0) return [];

    // Suaviza la envolvente con una gaussiana proporcional al periodo
    const radio = Math.max(1, Math.round(periodo));
    const local = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        let suma = 0;
        for (let d = -radio; d <= radio; d++) {
            const j = i + d;
            if (j < 0 || j >= n) continue;
            const x = (d * 32) / periodo;
            suma += valores[j] * Math.exp(-0.5 * x * x);
        }
        local[i] = suma;
    }

    const acumulado = new Float32Array(n);
    const anterior = new Int32Array(n).fill(-1);
    const desde = Math.round(2 * periodo);
    const hasta = Math.max(1, Math.round(periodo / 2));
    for (let i = 0; i < n; i++) {
        let mejor = -Infinity;
        let indiceMejor = -1;
        for (let j = Math.max(0, i - desde); j <= i - hasta; j++) {
            const salto = Math.log((i - j) / periodo);
            const puntaje = acumulado[j] - RIGIDEZ * salto * salto;
            if (puntaje > mejor) {
                mejor = puntaje;
                indiceMejor = j;
            }
        }
        acumulado[i] = local[i] + (indiceMejor >= 0 ? Math.max(0, mejor) : 0);
        anterior[i] = mejor > 0 ? indiceMejor : -1;
    }

    // El último pulso: el mejor acumulado del último periodo
    let ultimo = n - 1;
    for (let i = Math.max(0, n - Math.round(periodo)); i < n; i++) {
        if (acumulado[i] > acumulado[ultimo]) ultimo = i;
    }
    const pulsos: number[] = [];
    for (let i = ultimo; i >= 0; i = anterior[i]) pulsos.push(i);
    pulsos.reverse();

    // Quita los pulsos de los extremos sin ataques (silencio inicial/final)
    let sumaCuadrados = 0;
    for (const p of pulsos) sumaCuadrados += local[p] * local[p];
    const umbral = 0.5 * Math.sqrt(sumaCuadrados / Math.max(1, pulsos.length));
    let inicio = 0;
    let fin = pulsos.length;
    while (inicio < fin && local[pulsos[inicio]] < umbral) inicio++;
    while (fin > inicio && local[pulsos[fin - 1]] < umbral) fin--;
    return pulsos.slice(inicio, fin);
}

/**
 * Extiende los pulsos con el periodo medio para que cubran la canción
 * completa, de 0 a `duracion` (la cuadrícula necesita celdas en el silencio
 * del principio y del final).
 */
export function extenderPulsos(
    pulsos: readonly number[],
    periodo: number,
    duracion: number,
): number[] {
    if (pulsos.length === 0 || periodo <= 0) return [];
    const resultado = [...pulsos];
    for (let t = resultado[0] - periodo; t > -periodo / 2; t -= periodo) {
        resultado.unshift(Math.max(0, t));
    }
    for (
        let t = resultado[resultado.length - 1] + periodo;
        t < duracion - periodo / 2;
        t += periodo
    ) {
        resultado.push(t);
    }
    return resultado;
}

/**
 * Elige en cuál de los 4 pulsos cae el primer tiempo fuerte del compás:
 * los acordes suelen cambiar al inicio del compás.
 */
export function elegirTiempoFuerte(
    pulsos: readonly number[],
    segmentos: readonly Segmento[],
    periodo: number,
): number {
    const conteos = Array.from({ length: PULSOS_POR_COMPAS }, () => 0);
    const tolerancia = periodo / 2;
    let p = 0;
    for (let s = 1; s < segmentos.length; s++) {
        if (
            segmentos[s].acorde === SIN_ACORDE ||
            segmentos[s - 1].acorde === SIN_ACORDE
        )
            continue;
        const cambio = segmentos[s].inicio;
        while (p < pulsos.length - 1 && pulsos[p + 1] <= cambio) p++;
        const cercano =
            p < pulsos.length - 1 && pulsos[p + 1] - cambio < cambio - pulsos[p]
                ? p + 1
                : p;
        if (Math.abs(pulsos[cercano] - cambio) <= tolerancia) {
            conteos[cercano % PULSOS_POR_COMPAS]++;
        }
    }
    let mejor = 0;
    for (let k = 1; k < PULSOS_POR_COMPAS; k++) {
        if (conteos[k] > conteos[mejor]) mejor = k;
    }
    return mejor;
}

/** Tempo por defecto cuando no se detecta ritmo (p. ej. sin percusión). */
const BPM_RESPALDO = 120;

/**
 * Calcula tempo, pulsos y primer tiempo fuerte de una señal mono.
 * Si no encuentra ritmo usa una cuadrícula fija de 120 BPM (`detectado: false`).
 */
export function analizarRitmo(
    muestras: Float32Array,
    tasaMuestreo: number,
    segmentos: readonly Segmento[],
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
    const periodo = estimarPeriodo(envolvente);
    const cuadros = periodo ? seguirPulsos(envolvente.valores, periodo) : [];

    let detectado = cuadros.length >= PULSOS_POR_COMPAS;
    let periodoSegundos = periodo ? periodo / fps : 60 / BPM_RESPALDO;
    let pulsos: number[];
    if (detectado) {
        const tiempos = cuadros.map((c) => c / fps + envolvente.desfase);
        // Periodo real: mediana de las distancias entre pulsos
        const distancias = tiempos
            .slice(1)
            .map((t, i) => t - tiempos[i])
            .sort((a, b) => a - b);
        periodoSegundos =
            distancias[Math.floor(distancias.length / 2)] ?? periodoSegundos;
        pulsos = extenderPulsos(tiempos, periodoSegundos, duracion);
    } else {
        detectado = false;
        periodoSegundos = 60 / BPM_RESPALDO;
        pulsos = extenderPulsos([0], periodoSegundos, duracion);
    }

    return {
        bpm: Math.round((60 / periodoSegundos) * 10) / 10,
        pulsos,
        pulsosPorCompas: PULSOS_POR_COMPAS,
        primerTiempoFuerte: elegirTiempoFuerte(
            pulsos,
            segmentos,
            periodoSegundos,
        ),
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
