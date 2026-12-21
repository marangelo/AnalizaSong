import { describe, expect, it } from 'vite-plus/test';
import type { Segmento } from '@/lib/acordes';
import {
    agruparCompases,
    estiloAcorde,
    formatearTiempo,
    indicePulso,
    indiceSegmento,
    mostrarAcordeEnCelda,
    nombreAccesible,
    siguienteAcorde,
} from './utilidades';

const segmentos: Segmento[] = [
    { acorde: 'N', inicio: 0, fin: 1, confianza: 0 },
    { acorde: 'C', inicio: 1, fin: 3, confianza: 0.9 },
    { acorde: 'N', inicio: 3, fin: 3.5, confianza: 0 },
    { acorde: 'Am', inicio: 3.5, fin: 6, confianza: 0.8 },
];

describe('utilidades de la interfaz', () => {
    it('formatea minutos:segundos, truncando o redondeando', () => {
        expect(formatearTiempo(0)).toBe('0:00');
        expect(formatearTiempo(65.9)).toBe('1:05');
        expect(formatearTiempo(2.9, true)).toBe('0:03');
        expect(formatearTiempo(Number.NaN)).toBe('0:00');
    });

    it('encuentra el segmento que suena en cada instante', () => {
        expect(indiceSegmento(segmentos, 0.5)).toBe(0);
        expect(indiceSegmento(segmentos, 1)).toBe(1);
        expect(indiceSegmento(segmentos, 2.99)).toBe(1);
        expect(indiceSegmento(segmentos, 4)).toBe(3);
        expect(indiceSegmento(segmentos, 6)).toBe(3);
        expect(indiceSegmento([], 1)).toBe(-1);
    });

    it('el siguiente acorde salta los tramos sin acorde', () => {
        expect(siguienteAcorde(segmentos, 1)?.acorde).toBe('Am');
        expect(siguienteAcorde(segmentos, 3)).toBeNull();
    });

    it('da color por raíz y distingue mayores de menores', () => {
        expect(estiloAcorde('N').clase).toBe('bloque-sin-acorde');
        expect(estiloAcorde('C').clase).toBe('bloque-acorde');
        expect(estiloAcorde('Am').clase).toBe('bloque-acorde-menor');
        expect(estiloAcorde('C#').estilo).toEqual(estiloAcorde('Db').estilo);
    });

    it('nombra los acordes para lectores de pantalla', () => {
        expect(nombreAccesible('F#m')).toBe('F sostenido menor');
        expect(nombreAccesible('Bb')).toBe('B bemol mayor');
        expect(nombreAccesible('N')).toBe('sin acorde');
    });
});

describe('cuadrícula de pulsos', () => {
    it('indicePulso devuelve el último pulso que ya sonó', () => {
        const pulsos = [0, 0.5, 1, 1.5];
        expect(indicePulso(pulsos, 0)).toBe(0);
        expect(indicePulso(pulsos, 0.74)).toBe(1);
        expect(indicePulso(pulsos, 9)).toBe(3);
        expect(indicePulso(pulsos, -1)).toBe(-1);
        expect(indicePulso([], 1)).toBe(-1);
    });

    it('agruparCompases separa la anacrusa y completa compases de 4', () => {
        expect(agruparCompases(10, 2, 4)).toEqual([
            { numero: 0, pulsos: [0, 1] },
            { numero: 1, pulsos: [2, 3, 4, 5] },
            { numero: 2, pulsos: [6, 7, 8, 9] },
        ]);
        expect(agruparCompases(6, 0, 4)).toEqual([
            { numero: 1, pulsos: [0, 1, 2, 3] },
            { numero: 2, pulsos: [4, 5] },
        ]);
    });

    it('solo escribe el acorde cuando cambia', () => {
        const celdas = ['C', 'C', 'Am', 'N', 'Am'];
        expect(celdas.map((_, i) => mostrarAcordeEnCelda(celdas, i))).toEqual([
            true,
            false,
            true,
            false,
            true,
        ]);
    });
});
