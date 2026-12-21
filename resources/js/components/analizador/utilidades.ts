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

/** Compás de la cuadrícula: índices de sus pulsos (el primero puede ser incompleto). */
export interface Compas {
    numero: number;
    pulsos: number[];
}

/**
 * Agrupa los pulsos en compases. Los pulsos antes del primer tiempo fuerte
 * forman una anacrusa (compás incompleto, número 0).
 */
export function agruparCompases(
    totalPulsos: number,
    primerTiempoFuerte: number,
    pulsosPorCompas: number,
): Compas[] {
    const compases: Compas[] = [];
    if (primerTiempoFuerte > 0) {
        compases.push({
            numero: 0,
            pulsos: Array.from(
                { length: Math.min(primerTiempoFuerte, totalPulsos) },
                (_, i) => i,
            ),
        });
    }
    for (let i = primerTiempoFuerte; i < totalPulsos; i += pulsosPorCompas) {
        compases.push({
            numero: compases.length + (primerTiempoFuerte > 0 ? 0 : 1),
            pulsos: Array.from(
                { length: Math.min(pulsosPorCompas, totalPulsos - i) },
                (_, k) => i + k,
            ),
        });
    }
    return compases;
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
