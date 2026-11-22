import { Chord, Interval, Note } from 'tonal';
import { SIN_ACORDE } from './tipos';
import type { Segmento } from './tipos';

export type PreferenciaAlteracion = 'sostenidos' | 'bemoles';

/**
 * Transpone un acorde en cifrado americano (p. ej. 'Am', 'F#7') con Tonal.js.
 * 'N' (sin acorde) no cambia.
 */
export function transponerAcorde(
    acorde: string,
    semitonos: number,
    preferencia: PreferenciaAlteracion = 'sostenidos',
): string {
    if (acorde === SIN_ACORDE || semitonos % 12 === 0) return acorde;

    const datos = Chord.get(acorde);
    if (datos.empty || !datos.tonic) return acorde;

    const intervalo = Interval.fromSemitones(((semitonos % 12) + 12) % 12);
    const tonica = Note.simplify(Note.transpose(datos.tonic, intervalo));
    const alterada = tonica.includes('#')
        ? 'sostenidos'
        : tonica.includes('b')
          ? 'bemoles'
          : null;
    const nuevaTonica =
        alterada && alterada !== preferencia ? Note.enharmonic(tonica) : tonica;

    // Conserva el sufijo tal como venía (Am → Cm, no "C minor")
    return nuevaTonica + acorde.slice(datos.tonic.length);
}

export function transponerSegmentos(
    segmentos: readonly Segmento[],
    semitonos: number,
    preferencia: PreferenciaAlteracion = 'sostenidos',
): Segmento[] {
    if (semitonos % 12 === 0) return [...segmentos];
    return segmentos.map((s) => ({
        ...s,
        acorde: transponerAcorde(s.acorde, semitonos, preferencia),
    }));
}
