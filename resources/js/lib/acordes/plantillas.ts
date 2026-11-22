import type { IdTipoAcorde, Plantilla, TipoAcorde } from './tipos';

/** Nombres de las 12 clases de nota (índice 0 = C), con sostenidos. */
export const NOMBRES_NOTAS = [
    'C',
    'C#',
    'D',
    'D#',
    'E',
    'F',
    'F#',
    'G',
    'G#',
    'A',
    'A#',
    'B',
] as const;

/**
 * Registro de tipos de acorde. Para agregar uno nuevo basta con añadirlo aquí
 * y activarlo en `OpcionesAnalisis.tiposAcorde`.
 */
export const TIPOS_ACORDE: Record<IdTipoAcorde, TipoAcorde> = {
    mayor: { id: 'mayor', sufijo: '', intervalos: [0, 4, 7] },
    menor: { id: 'menor', sufijo: 'm', intervalos: [0, 3, 7] },
    '7': { id: '7', sufijo: '7', intervalos: [0, 4, 7, 10] },
    maj7: { id: 'maj7', sufijo: 'maj7', intervalos: [0, 4, 7, 11] },
    m7: { id: 'm7', sufijo: 'm7', intervalos: [0, 3, 7, 10] },
    sus2: { id: 'sus2', sufijo: 'sus2', intervalos: [0, 2, 7] },
    sus4: { id: 'sus4', sufijo: 'sus4', intervalos: [0, 5, 7] },
    dim: { id: 'dim', sufijo: 'dim', intervalos: [0, 3, 6] },
};

/** Tipos activos en la fase 1. */
export const TIPOS_FASE_1: readonly IdTipoAcorde[] = ['mayor', 'menor'];

export function nombreAcorde(raiz: number, tipo: IdTipoAcorde): string {
    return NOMBRES_NOTAS[((raiz % 12) + 12) % 12] + TIPOS_ACORDE[tipo].sufijo;
}

/** Normaliza un vector a norma L2 = 1 (en el sitio). Devuelve la norma original. */
export function normalizarL2(vector: Float32Array): number {
    let suma = 0;
    for (let i = 0; i < vector.length; i++) suma += vector[i] * vector[i];
    const norma = Math.sqrt(suma);
    if (norma > 0) {
        for (let i = 0; i < vector.length; i++) vector[i] /= norma;
    }
    return norma;
}

/** Genera las plantillas binarias (12 raíces × cada tipo) normalizadas. */
export function generarPlantillas(
    tipos: readonly IdTipoAcorde[] = TIPOS_FASE_1,
): Plantilla[] {
    const plantillas: Plantilla[] = [];
    for (const tipo of tipos) {
        const definicion = TIPOS_ACORDE[tipo];
        for (let raiz = 0; raiz < 12; raiz++) {
            const vector = new Float32Array(12);
            for (const intervalo of definicion.intervalos) {
                vector[(raiz + intervalo) % 12] = 1;
            }
            normalizarL2(vector);
            plantillas.push({
                nombre: nombreAcorde(raiz, tipo),
                raiz,
                tipo,
                vector,
            });
        }
    }
    return plantillas;
}
