import { describe, expect, it } from 'vite-plus/test';
import { mezclarAMono } from '../audio';
import { similitudCoseno } from '../clasificador';
import { generarPlantillas, TIPOS_ACORDE } from '../plantillas';
import { eliminarSegmentosCortos, unirSegmentos } from '../segmentos';
import { transponerAcorde, transponerSegmentos } from '../transponer';

describe('plantillas', () => {
    it('la fase 1 genera 12 mayores y 12 menores normalizadas', () => {
        const plantillas = generarPlantillas();
        expect(plantillas).toHaveLength(24);
        expect(plantillas.map((p) => p.nombre)).toContain('C#m');
        plantillas.forEach((p) =>
            expect(Math.hypot(...p.vector)).toBeCloseTo(1, 5),
        );
    });

    it('C mayor activa C, E y G; A menor activa A, C y E', () => {
        const plantillas = generarPlantillas();
        const activas = (nombre: string) =>
            [...plantillas.find((p) => p.nombre === nombre)!.vector]
                .map((v, i) => (v > 0 ? i : -1))
                .filter((i) => i >= 0);
        expect(activas('C')).toEqual([0, 4, 7]);
        expect(activas('Am')).toEqual([0, 4, 9]);
    });

    it('el registro ya trae los tipos de la fase 2', () => {
        const plantillas = generarPlantillas([
            '7',
            'maj7',
            'm7',
            'sus2',
            'sus4',
            'dim',
        ]);
        expect(plantillas).toHaveLength(72);
        expect(plantillas.map((p) => p.nombre)).toEqual(
            expect.arrayContaining([
                'G7',
                'Fmaj7',
                'Dm7',
                'Dsus2',
                'Asus4',
                'Bdim',
            ]),
        );
        expect(TIPOS_ACORDE.dim.intervalos).toEqual([0, 3, 6]);
    });
});

describe('similitudCoseno', () => {
    it('vale 1 para vectores iguales, 0 para ortogonales o vacíos', () => {
        expect(
            similitudCoseno(Float32Array.of(1, 2), Float32Array.of(2, 4)),
        ).toBeCloseTo(1);
        expect(
            similitudCoseno(Float32Array.of(1, 0), Float32Array.of(0, 1)),
        ).toBe(0);
        expect(
            similitudCoseno(Float32Array.of(0, 0), Float32Array.of(1, 1)),
        ).toBe(0);
    });
});

describe('segmentos', () => {
    const plantillas = generarPlantillas();
    const C = plantillas.findIndex((p) => p.nombre === 'C');
    const G = plantillas.findIndex((p) => p.nombre === 'G');
    const tiempo = {
        tasaMuestreo: 100,
        tamVentana: 20,
        salto: 10,
        duracion: 1,
    };

    it('une ventanas consecutivas y promedia la confianza', () => {
        const segmentos = unirSegmentos(
            Int32Array.of(C, C, C, G, G, -1),
            Float32Array.of(0.9, 0.8, 0.7, 0.6, 0.8, 0),
            plantillas,
            tiempo,
        );
        expect(segmentos.map((s) => s.acorde)).toEqual(['C', 'G', 'N']);
        // Límite entre ventanas = punto medio entre sus centros: (10·i + 5) / 100
        expect(segmentos[0].inicio).toBe(0);
        expect(segmentos[0].fin).toBeCloseTo(0.35);
        expect(segmentos[0].confianza).toBeCloseTo(0.8);
        expect(segmentos[1].inicio).toBeCloseTo(0.35);
        expect(segmentos[1].fin).toBeCloseTo(0.55);
        expect(segmentos[2].inicio).toBeCloseTo(0.55);
        expect(segmentos[2].fin).toBe(1);
    });

    it('absorbe segmentos cortos y une vecinos iguales', () => {
        const resultado = eliminarSegmentosCortos(
            [
                { acorde: 'C', inicio: 0, fin: 2, confianza: 0.9 },
                { acorde: 'F', inicio: 2, fin: 2.1, confianza: 0.6 },
                { acorde: 'C', inicio: 2.1, fin: 4, confianza: 0.8 },
                { acorde: 'G', inicio: 4, fin: 6, confianza: 0.9 },
            ],
            0.3,
        );
        expect(resultado.map((s) => [s.acorde, s.inicio, s.fin])).toEqual([
            ['C', 0, 4],
            ['G', 4, 6],
        ]);
    });
});

describe('transponer (Tonal.js)', () => {
    it.each([
        ['C', 2, 'D'],
        ['Am', 3, 'Cm'],
        ['C', 1, 'C#'],
        ['F#m', -2, 'Em'],
        ['G7', 5, 'C7'],
        ['B', 1, 'C'],
        ['A#', 12, 'A#'],
        ['N', 4, 'N'],
    ])('%s %+d semitonos → %s', (acorde, semitonos, esperado) => {
        expect(transponerAcorde(acorde, semitonos)).toBe(esperado);
    });

    it('respeta la preferencia por bemoles', () => {
        expect(transponerAcorde('C', 1, 'bemoles')).toBe('Db');
        expect(transponerAcorde('G', 3, 'bemoles')).toBe('Bb');
        expect(transponerAcorde('Dm', 1, 'sostenidos')).toBe('D#m');
    });

    it('transpone todos los segmentos sin tocar los tiempos', () => {
        const segmentos = [{ acorde: 'Am', inicio: 0, fin: 1, confianza: 0.8 }];
        expect(transponerSegmentos(segmentos, 2)).toEqual([
            { acorde: 'Bm', inicio: 0, fin: 1, confianza: 0.8 },
        ]);
    });
});

describe('mezclarAMono', () => {
    it('promedia los canales', () => {
        const mono = mezclarAMono([
            Float32Array.of(1, 0, 0.5),
            Float32Array.of(0, 1, 0.5),
        ]);
        expect([...mono]).toEqual([0.5, 0.5, 0.5]);
    });
});
