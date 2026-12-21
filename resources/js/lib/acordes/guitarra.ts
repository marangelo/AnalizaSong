import { Note } from 'tonal';
import { transponerAcorde } from './transponer';
import type { PreferenciaAlteracion } from './transponer';
import { SIN_ACORDE } from './tipos';

/**
 * Posiciones de guitarra (afinación estándar) para dibujar diagramas.
 * Cuerdas de la 6.ª (Mi grave) a la 1.ª (Mi agudo).
 */
export interface PosicionGuitarra {
    /** Traste por cuerda: null = no se toca, 0 = al aire. */
    trastes: readonly (number | null)[];
    /** Dedo por cuerda (1 índice ... 4 meñique); 0 = ninguno. */
    dedos: readonly number[];
    /** Cejilla: traste y cuerdas que cubre (índices 0 = 6.ª ... 5 = 1.ª). */
    cejilla?: { traste: number; desde: number; hasta: number };
}

type Forma = [string, string, PosicionGuitarra['cejilla']?];

/**
 * Formas por clase de altura (0 = C ... 11 = B). Trastes y dedos como texto
 * de 6 caracteres ('x' = no se toca); los trastes de dos cifras van en
 * base 36 ('a' = 10, 'b' = 11).
 */
const MAYORES: Record<number, Forma> = {
    0: ['x32010', '032010'],
    1: ['x46664', '013331', { traste: 4, desde: 1, hasta: 5 }],
    2: ['xx0232', '000132'],
    3: ['x68886', '013331', { traste: 6, desde: 1, hasta: 5 }],
    4: ['022100', '023100'],
    5: ['133211', '134211', { traste: 1, desde: 0, hasta: 5 }],
    6: ['244322', '134211', { traste: 2, desde: 0, hasta: 5 }],
    7: ['320003', '210003'],
    8: ['466544', '134211', { traste: 4, desde: 0, hasta: 5 }],
    9: ['x02220', '001230'],
    10: ['x13331', '013331', { traste: 1, desde: 1, hasta: 5 }],
    11: ['x24442', '013331', { traste: 2, desde: 1, hasta: 5 }],
};

const MENORES: Record<number, Forma> = {
    0: ['x35543', '013421', { traste: 3, desde: 1, hasta: 5 }],
    1: ['x46654', '013421', { traste: 4, desde: 1, hasta: 5 }],
    2: ['xx0231', '000231'],
    3: ['x68876', '013421', { traste: 6, desde: 1, hasta: 5 }],
    4: ['022000', '023000'],
    5: ['133111', '134111', { traste: 1, desde: 0, hasta: 5 }],
    6: ['244222', '134111', { traste: 2, desde: 0, hasta: 5 }],
    7: ['355333', '134111', { traste: 3, desde: 0, hasta: 5 }],
    8: ['466444', '134111', { traste: 4, desde: 0, hasta: 5 }],
    9: ['x02210', '002310'],
    10: ['x13321', '013421', { traste: 1, desde: 1, hasta: 5 }],
    11: ['x24432', '013421', { traste: 2, desde: 1, hasta: 5 }],
};

function crearPosicion([trastes, dedos, cejilla]: Forma): PosicionGuitarra {
    return {
        trastes: trastes
            .split('')
            .map((c) => (c === 'x' ? null : Number.parseInt(c, 36))),
        dedos: dedos.split('').map(Number),
        ...(cejilla ? { cejilla } : {}),
    };
}

/**
 * Posición para un acorde mayor o menor ('C', 'F#m', 'Bb'...). `null` para
 * 'N' o para tipos sin diagrama (7, sus, dim...).
 */
export function posicionGuitarra(acorde: string): PosicionGuitarra | null {
    if (acorde === SIN_ACORDE) return null;
    const partes = /^([A-G][#b]?)(m?)$/.exec(acorde);
    if (!partes) return null;
    const clase = Note.chroma(partes[1]);
    if (clase === undefined || Number.isNaN(clase)) return null;
    const tabla = partes[2] === 'm' ? MENORES : MAYORES;
    return crearPosicion(tabla[clase]);
}

/**
 * Primer traste que muestra el diagrama: 1 si la forma cabe desde la
 * cejuela; si no, el traste más bajo que se pisa.
 */
export function trasteInicial(posicion: PosicionGuitarra, filas = 4): number {
    const pisados = posicion.trastes.filter(
        (t): t is number => t !== null && t > 0,
    );
    if (pisados.length === 0) return 1;
    return Math.max(...pisados) <= filas ? 1 : Math.min(...pisados);
}

/**
 * Acorde que se toca con capo: suena igual que `acorde`, pero la forma
 * está `capo` semitonos más abajo (capo 2 + forma de G = suena A).
 */
export function acordeConCapo(
    acorde: string,
    capo: number,
    preferencia: PreferenciaAlteracion = 'sostenidos',
): string {
    return capo === 0 ? acorde : transponerAcorde(acorde, -capo, preferencia);
}
