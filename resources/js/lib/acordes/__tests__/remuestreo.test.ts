import { describe, expect, it } from 'vite-plus/test';
import { analizarMuestras } from '../analizador';
import { reducirTasa } from '../remuestreo';
import { acordeSintetico } from './sintesis';

describe('reducirTasa', () => {
    it('promedia bloques y divide la tasa por un factor entero', () => {
        const { muestras, tasaMuestreo } = reducirTasa(
            Float32Array.of(1, 3, 5, 7, 9),
            44100,
            22050,
        );
        expect(tasaMuestreo).toBe(22050);
        expect([...muestras]).toEqual([2, 6]);
    });

    it('no reduce si la tasa ya está cerca del objetivo o el objetivo es 0', () => {
        const senal = Float32Array.of(1, 2, 3);
        expect(reducirTasa(senal, 32000, 22050).muestras).toBe(senal);
        expect(reducirTasa(senal, 44100, 0).muestras).toBe(senal);
    });
});

describe('tasas de muestreo reales', () => {
    it.each([44100, 48000])('detecta Am grabado a %d Hz', (tasa) => {
        const senal = acordeSintetico(['A3', 'C4', 'E4'], 2, tasa);
        const { segmentos, duracion } = analizarMuestras(senal, tasa);
        expect(
            segmentos.filter((s) => s.acorde !== 'N').map((s) => s.acorde),
        ).toEqual(['Am']);
        expect(duracion).toBeCloseTo(2, 5);
        expect(segmentos.at(-1)?.fin).toBeCloseTo(2, 5);
    });
});
