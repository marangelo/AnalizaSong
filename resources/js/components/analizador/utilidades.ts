import type { CSSProperties } from 'react';
import { Chord, Note } from 'tonal';
import { SIN_ACORDE } from '@/lib/acordes';
import type { Segmento } from '@/lib/acordes';

/**
 * 1:05 / 12:34 (minutos:segundos). El reproductor trunca (como cualquier
 * reloj); los inicios de acorde se redondean al segundo más cercano.
 */
export function formatearTiempo(segundos: number, redondear = false): string {
    if (!Number.isFinite(segundos) || segundos < 0) return '0:00';
    const total = redondear ? Math.round(segundos) : Math.floor(segundos);
    const minutos = Math.floor(total / 60);
    return `${minutos}:${String(total % 60).padStart(2, '0')}`;
}

/** Índice del segmento que contiene `tiempo` (búsqueda binaria), o -1. */
export function indiceSegmento(
    segmentos: readonly Segmento[],
    tiempo: number,
): number {
    let bajo = 0;
    let alto = segmentos.length - 1;
    while (bajo <= alto) {
        const medio = (bajo + alto) >> 1;
        const s = segmentos[medio];
        if (tiempo < s.inicio) alto = medio - 1;
        else if (tiempo >= s.fin) bajo = medio + 1;
        else return medio;
    }
    // Al final exacto de la canción, el último segmento sigue activo
    return segmentos.length && tiempo >= segmentos[segmentos.length - 1].fin
        ? segmentos.length - 1
        : -1;
}

/** Siguiente segmento con acorde (salta los 'N'), o null. */
export function siguienteAcorde(
    segmentos: readonly Segmento[],
    indice: number,
): Segmento | null {
    for (let i = indice + 1; i < segmentos.length; i++) {
        if (segmentos[i].acorde !== SIN_ACORDE) return segmentos[i];
    }
    return null;
}

interface EstiloAcorde {
    clase: string;
    estilo: CSSProperties;
}

/** Clase de color y tono (`--tono`) para un acorde según su raíz. */
export function estiloAcorde(acorde: string): EstiloAcorde {
    if (acorde === SIN_ACORDE)
        return { clase: 'bloque-sin-acorde', estilo: {} };
    const datos = Chord.get(acorde);
    const raiz = datos.tonic ? Note.chroma(datos.tonic) : 0;
    // Quintas consecutivas quedan en tonos vecinos: C, G, D... avanzan 30°
    const tono = ((raiz * 7) % 12) * 30 + 20;
    return {
        clase:
            datos.quality === 'Minor' ? 'bloque-acorde-menor' : 'bloque-acorde',
        estilo: { '--tono': tono } as CSSProperties,
    };
}

/** Nombre legible para lectores de pantalla. */
export function nombreAccesible(acorde: string): string {
    if (acorde === SIN_ACORDE) return 'sin acorde';
    const datos = Chord.get(acorde);
    if (!datos.tonic) return acorde;
    const nota = datos.tonic.replace('#', ' sostenido').replace('b', ' bemol');
    return datos.quality === 'Minor' ? `${nota} menor` : `${nota} mayor`;
}

/** Índice del último pulso que ya sonó en `tiempo` (búsqueda binaria), o -1. */
export function indicePulso(pulsos: readonly number[], tiempo: number): number {
    let bajo = 0;
    let alto = pulsos.length - 1;
    let resultado = -1;
    while (bajo <= alto) {
        const medio = (bajo + alto) >> 1;
        if (pulsos[medio] <= tiempo) {
            resultado = medio;
            bajo = medio + 1;
        } else {
            alto = medio - 1;
        }
    }
    return resultado;
}

/** ¿Hay que escribir el acorde en esta celda? Solo cuando cambia. */
export function mostrarAcordeEnCelda(
    celdas: readonly string[],
    indice: number,
): boolean {
    return (
        celdas[indice] !== SIN_ACORDE &&
        (indice === 0 || celdas[indice] !== celdas[indice - 1])
    );
}

/**
 * Siguiente tempo al bajar o subir: múltiplos de 5 BPM (134 → 130 → 125,
 * 134 → 135 → 140), sin salir del 50 % al 150 % del tempo original.
 */
export function siguienteTempo(
    actual: number,
    direccion: 1 | -1,
    original: number,
): number {
    const destino =
        direccion > 0
            ? Math.floor(actual / 5) * 5 + 5
            : Math.ceil(actual / 5) * 5 - 5;
    return Math.min(
        Math.floor(original * 1.5),
        Math.max(Math.ceil(original * 0.5), destino),
    );
}
