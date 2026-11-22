import { INDICE_SIN_ACORDE } from './clasificador';
import { SIN_ACORDE } from './tipos';
import type { Plantilla, Segmento } from './tipos';

export interface TiempoVentanas {
    tasaMuestreo: number;
    tamVentana: number;
    salto: number;
    duracion: number;
}

/**
 * Límite temporal entre la ventana `i - 1` y la `i`: el punto medio entre
 * sus centros. La primera empieza en 0 y la última termina en la duración.
 */
function limite(i: number, total: number, tiempo: TiempoVentanas): number {
    if (i <= 0) return 0;
    if (i >= total) return tiempo.duracion;
    const centro = i * tiempo.salto + tiempo.tamVentana / 2;
    return Math.min(
        tiempo.duracion,
        (centro - tiempo.salto / 2) / tiempo.tasaMuestreo,
    );
}

/**
 * Une ventanas consecutivas con el mismo acorde en segmentos
 * `{ acorde, inicio, fin, confianza }`.
 */
export function unirSegmentos(
    etiquetas: Int32Array,
    confianzas: Float32Array,
    plantillas: readonly Plantilla[],
    tiempo: TiempoVentanas,
): Segmento[] {
    const total = etiquetas.length;
    const segmentos: Segmento[] = [];
    let desde = 0;

    for (let i = 1; i <= total; i++) {
        if (i < total && etiquetas[i] === etiquetas[desde]) continue;

        let suma = 0;
        for (let j = desde; j < i; j++) suma += confianzas[j];
        const etiqueta = etiquetas[desde];
        segmentos.push({
            acorde:
                etiqueta === INDICE_SIN_ACORDE
                    ? SIN_ACORDE
                    : plantillas[etiqueta].nombre,
            inicio: limite(desde, total, tiempo),
            fin: limite(i, total, tiempo),
            confianza: suma / (i - desde),
        });
        desde = i;
    }
    return segmentos;
}

/**
 * Absorbe los segmentos más cortos que `duracionMinima` en el vecino más
 * largo y vuelve a unir los vecinos iguales.
 */
export function eliminarSegmentosCortos(
    segmentos: readonly Segmento[],
    duracionMinima: number,
): Segmento[] {
    if (duracionMinima <= 0 || segmentos.length < 2) return [...segmentos];

    const resultado = segmentos.map((s) => ({ ...s }));
    let cambio = true;
    while (cambio && resultado.length > 1) {
        cambio = false;
        let indiceCorto = -1;
        let duracionCorta = duracionMinima;
        resultado.forEach((s, i) => {
            const duracion = s.fin - s.inicio;
            if (duracion < duracionCorta) {
                duracionCorta = duracion;
                indiceCorto = i;
            }
        });
        if (indiceCorto === -1) break;

        const previo = resultado[indiceCorto - 1];
        const siguiente = resultado[indiceCorto + 1];
        const corto = resultado[indiceCorto];
        const destino =
            !siguiente ||
            (previo &&
                previo.fin - previo.inicio >= siguiente.fin - siguiente.inicio)
                ? previo
                : siguiente;
        destino.inicio = Math.min(destino.inicio, corto.inicio);
        destino.fin = Math.max(destino.fin, corto.fin);
        resultado.splice(indiceCorto, 1);
        cambio = true;

        // Unir vecinos que quedaron con el mismo acorde
        for (let i = resultado.length - 1; i > 0; i--) {
            if (resultado[i].acorde === resultado[i - 1].acorde) {
                const a = resultado[i - 1];
                const b = resultado[i];
                const da = a.fin - a.inicio;
                const db = b.fin - b.inicio;
                a.confianza =
                    (a.confianza * da + b.confianza * db) / (da + db || 1);
                a.fin = b.fin;
                resultado.splice(i, 1);
            }
        }
    }
    return resultado;
}
