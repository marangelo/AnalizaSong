import { describe, expect, it } from 'vite-plus/test';
import { analizarMuestras } from '../analizador';
import { calcularCromagrama } from '../cromagrama';
import { NOMBRES_NOTAS } from '../plantillas';
import type { MetodoSuavizado, Segmento } from '../tipos';
import {
    acordeSintetico,
    agregarRuido,
    concatenar,
    silencio,
    TASA,
} from './sintesis';

/** Acorde que más tiempo ocupa en el resultado. */
function acordeDominante(segmentos: Segmento[]): string {
    const duraciones = new Map<string, number>();
    for (const s of segmentos) {
        duraciones.set(
            s.acorde,
            (duraciones.get(s.acorde) ?? 0) + s.fin - s.inicio,
        );
    }
    return [...duraciones.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

function sinN(segmentos: Segmento[]): Segmento[] {
    return segmentos.filter((s) => s.acorde !== 'N');
}

describe('cromagrama', () => {
    it('una senoidal de 440 Hz cae en la nota A', () => {
        const { cromas } = calcularCromagrama(acordeSintetico(['A4'], 1), TASA);
        const croma = cromas[Math.floor(cromas.length / 2)];
        const maximo = croma.indexOf(Math.max(...croma));
        expect(NOMBRES_NOTAS[maximo]).toBe('A');
    });

    it('recalcula los filtros al cambiar la tasa de muestreo', () => {
        calcularCromagrama(acordeSintetico(['A4'], 0.5, 44100), 44100);
        const { cromas } = calcularCromagrama(
            acordeSintetico(['E4'], 0.5, 16000),
            16000,
        );
        const croma = cromas[Math.floor(cromas.length / 2)];
        expect(NOMBRES_NOTAS[croma.indexOf(Math.max(...croma))]).toBe('E');
    });

    it('cada vector queda normalizado (norma 1) y el silencio en ceros', () => {
        const { cromas, energias } = calcularCromagrama(
            concatenar(acordeSintetico(['C4', 'E4', 'G4'], 0.6), silencio(0.6)),
            TASA,
        );
        const norma = Math.hypot(...cromas[2]);
        expect(norma).toBeCloseTo(1, 4);
        expect(energias[energias.length - 1]).toBe(0);
        expect(Math.max(...cromas[cromas.length - 1])).toBe(0);
    });
});

describe('detección de acordes sintéticos', () => {
    const casos: [string, string[]][] = [
        ['C', ['C4', 'E4', 'G4']],
        ['Am', ['A3', 'C4', 'E4']],
        ['G', ['G3', 'B3', 'D4']],
        ['Em', ['E3', 'G3', 'B3']],
        ['F', ['F3', 'A3', 'C4']],
        ['D', ['D4', 'F#4', 'A4']],
        ['F#m', ['F#3', 'A3', 'C#4']],
        ['A#', ['A#3', 'D4', 'F4']],
    ];

    it.each(casos)('detecta %s', (esperado, notas) => {
        const { segmentos } = analizarMuestras(acordeSintetico(notas, 2), TASA);
        expect(acordeDominante(segmentos)).toBe(esperado);
        expect(sinN(segmentos)).toHaveLength(1);
        expect(sinN(segmentos)[0].confianza).toBeGreaterThan(0.8);
    });

    it('detecta acordes en inversión (C/E)', () => {
        const { segmentos } = analizarMuestras(
            acordeSintetico(['E3', 'G3', 'C4'], 2),
            TASA,
        );
        expect(acordeDominante(segmentos)).toBe('C');
    });

    it('detecta el acorde aunque haya ruido de fondo', () => {
        const senal = agregarRuido(
            acordeSintetico(['A3', 'C4', 'E4'], 2),
            0.05,
        );
        const { segmentos } = analizarMuestras(senal, TASA);
        expect(acordeDominante(segmentos)).toBe('Am');
    });

    it('marca el silencio como N', () => {
        const { segmentos } = analizarMuestras(silencio(2), TASA);
        expect(segmentos).toEqual([
            expect.objectContaining({ acorde: 'N', inicio: 0, fin: 2 }),
        ]);
    });

    it('reporta el progreso de 0 a 1 en orden', () => {
        const avances: number[] = [];
        analizarMuestras(
            acordeSintetico(['C4', 'E4', 'G4'], 3),
            TASA,
            {},
            (f) => avances.push(f),
        );
        expect(avances.length).toBeGreaterThan(2);
        expect(avances.at(-1)).toBe(1);
        expect([...avances].sort((a, b) => a - b)).toEqual(avances);
    });
});

describe('progresión C → Am → F → G', () => {
    const progresion = [
        ['C', ['C4', 'E4', 'G4']],
        ['Am', ['A3', 'C4', 'E4']],
        ['F', ['F3', 'A3', 'C4']],
        ['G', ['G3', 'B3', 'D4']],
    ] as const;
    const duracion = 2;
    const senal = concatenar(
        ...progresion.map(([, notas]) => acordeSintetico([...notas], duracion)),
        silencio(1),
    );

    it.each<MetodoSuavizado>(['hmm', 'mediana', 'ninguno'])(
        'encuentra los cuatro acordes en orden con suavizado "%s"',
        (metodo) => {
            const {
                segmentos,
                ritmo,
                duracion: total,
            } = analizarMuestras(senal, TASA, {
                metodoSuavizado: metodo,
            });

            expect(sinN(segmentos).map((s) => s.acorde)).toEqual([
                'C',
                'Am',
                'F',
                'G',
            ]);
            expect(segmentos.at(-1)?.acorde).toBe('N');
            expect(total).toBeCloseTo(9, 2);

            // Los cambios caen sobre un pulso a ±1 pulso del límite real: sin
            // percusión la rejilla sale de los propios cambios (aquí cada 3,5
            // pulsos) y el HMM puede llevarlos al inicio de compás más cercano
            const tolerancia = 60 / ritmo.bpm + 0.05;
            sinN(segmentos).forEach((s, i) => {
                expect(Math.abs(s.inicio - i * duracion)).toBeLessThan(
                    tolerancia,
                );
                expect(Math.abs(s.fin - (i + 1) * duracion)).toBeLessThan(
                    tolerancia,
                );
            });

            // Los segmentos cubren toda la canción sin huecos
            expect(segmentos[0].inicio).toBe(0);
            expect(segmentos.at(-1)?.fin).toBeCloseTo(total, 5);
            segmentos
                .slice(1)
                .forEach((s, i) =>
                    expect(s.inicio).toBeCloseTo(segmentos[i].fin, 5),
                );
        },
    );
});
