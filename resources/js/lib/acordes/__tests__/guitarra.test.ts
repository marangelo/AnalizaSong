import { Chord, Note } from 'tonal';
import { describe, expect, it } from 'vite-plus/test';
import { acordeConCapo, posicionGuitarra, trasteInicial } from '../guitarra';
import { NOMBRES_NOTAS } from '../plantillas';

/** Afinación estándar, de la 6.ª a la 1.ª cuerda (clases de altura). */
const AFINACION = [4, 9, 2, 7, 11, 4];

describe('posiciones de guitarra', () => {
    const acordes = NOMBRES_NOTAS.flatMap((n) => [n, `${n}m`]);

    it.each(acordes)('%s suena con las notas del acorde', (acorde) => {
        const posicion = posicionGuitarra(acorde);
        expect(posicion).not.toBeNull();
        const esperadas = new Set(
            Chord.get(acorde).notes.map((n) => Note.chroma(n)),
        );
        const sonando = new Set(
            posicion!.trastes.flatMap((t, cuerda) =>
                t === null ? [] : [(AFINACION[cuerda] + t) % 12],
            ),
        );
        // Todas las notas del acorde suenan y no hay notas ajenas
        expect(sonando).toEqual(esperadas);
        // La nota más grave es la raíz
        const grave = posicion!.trastes.findIndex((t) => t !== null);
        expect((AFINACION[grave] + posicion!.trastes[grave]!) % 12).toBe(
            Note.chroma(Chord.get(acorde).tonic!),
        );
    });

    it('la cejilla coincide con los trastes que cubre', () => {
        for (const acorde of acordes) {
            const { cejilla, trastes, dedos } = posicionGuitarra(acorde)!;
            if (!cejilla) continue;
            expect(trastes[cejilla.desde]).toBe(cejilla.traste);
            expect(trastes[cejilla.hasta]).toBe(cejilla.traste);
            expect(dedos[cejilla.desde]).toBe(1);
        }
    });

    it('acepta bemoles y rechaza lo que no tiene diagrama', () => {
        expect(posicionGuitarra('Bb')).toEqual(posicionGuitarra('A#'));
        expect(posicionGuitarra('N')).toBeNull();
        expect(posicionGuitarra('G7')).toBeNull();
    });

    it('trasteInicial: 1 para formas abiertas, la cejilla para las altas', () => {
        expect(trasteInicial(posicionGuitarra('C')!)).toBe(1);
        expect(trasteInicial(posicionGuitarra('F')!)).toBe(1);
        expect(trasteInicial(posicionGuitarra('C#')!)).toBe(4);
        expect(trasteInicial(posicionGuitarra('D#m')!)).toBe(6);
    });

    it('con capo se toca la forma más baja que suena igual', () => {
        expect(acordeConCapo('A', 2)).toBe('G');
        expect(acordeConCapo('Bm', 2)).toBe('Am');
        expect(acordeConCapo('C', 3, 'sostenidos')).toBe('A');
        expect(acordeConCapo('C', 0)).toBe('C');
        expect(acordeConCapo('N', 4)).toBe('N');
    });
});
