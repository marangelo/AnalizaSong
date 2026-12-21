import { describe, expect, it } from 'vite-plus/test';
import { analizarMuestras } from '../analizador';
import {
    acordesPorPulso,
    analizarRitmo,
    elegirTiempoFuerte,
    extenderPulsos,
} from '../ritmo';
import type { Segmento } from '../tipos';
import { acordeSintetico, agregarRuido, concatenar, TASA } from './sintesis';

/** Golpes cortos de ruido (como un bombo/caja) a un tempo fijo. */
function pistaGolpes(
    bpm: number,
    segundos: number,
    desfase = 0,
    tasa = TASA,
): Float32Array {
    const senal = new Float32Array(Math.round(segundos * tasa));
    const periodo = 60 / bpm;
    const largoGolpe = Math.round(0.04 * tasa);
    let estado = 7;
    for (let t = desfase; t < segundos; t += periodo) {
        const inicio = Math.round(t * tasa);
        for (let i = 0; i < largoGolpe && inicio + i < senal.length; i++) {
            estado = (estado * 1664525 + 1013904223) >>> 0;
            const ruido = (estado / 0xffffffff - 0.5) * 2;
            senal[inicio + i] += 0.6 * ruido * Math.exp(-i / (0.008 * tasa));
        }
    }
    return senal;
}

function golpesEsperados(bpm: number, segundos: number, desfase = 0) {
    const tiempos: number[] = [];
    for (let t = desfase; t < segundos; t += 60 / bpm) tiempos.push(t);
    return tiempos;
}

/** Distancia de cada pulso detectado al golpe real más cercano. */
function errores(detectados: number[], reales: number[]): number[] {
    return detectados.map((d) =>
        Math.min(...reales.map((r) => Math.abs(r - d))),
    );
}

describe('ritmo', () => {
    it.each([90, 120, 140])('detecta %i BPM en una pista de golpes', (bpm) => {
        const senal = pistaGolpes(bpm, 20, 0.25);
        const ritmo = analizarRitmo(senal, TASA, []);
        expect(ritmo.detectado).toBe(true);
        expect(Math.abs(ritmo.bpm - bpm)).toBeLessThan(2);

        // Los pulsos caen sobre los golpes (±30 ms)
        const reales = golpesEsperados(bpm, 20, 0.25);
        const dentro = ritmo.pulsos.filter((t) => t > 1 && t < 19);
        const peores = errores(dentro, reales);
        expect(Math.max(...peores)).toBeLessThan(0.03);
    });

    it('resiste ruido de fondo', () => {
        const senal = agregarRuido(pistaGolpes(100, 20, 0.1), 0.05, 3);
        const ritmo = analizarRitmo(senal, TASA, []);
        expect(Math.abs(ritmo.bpm - 100)).toBeLessThan(2);
    });

    it('los pulsos cubren la canción completa', () => {
        // 3 s de silencio, golpes y 3 s de silencio
        const senal = concatenar(
            new Float32Array(3 * TASA),
            pistaGolpes(120, 10),
            new Float32Array(3 * TASA),
        );
        const { pulsos } = analizarRitmo(senal, TASA, []);
        expect(pulsos[0]).toBeLessThan(0.5);
        expect(pulsos[pulsos.length - 1]).toBeGreaterThan(15);
        // Siempre crecientes
        pulsos.slice(1).forEach((t, i) => expect(t).toBeGreaterThan(pulsos[i]));
    });

    it('sin ritmo usa una cuadrícula fija de 120 BPM', () => {
        const ritmo = analizarRitmo(new Float32Array(5 * TASA), TASA, []);
        expect(ritmo.detectado).toBe(false);
        expect(ritmo.bpm).toBe(120);
        expect(ritmo.pulsos.length).toBeGreaterThanOrEqual(9);
    });

    it('extenderPulsos rellena antes y después con el periodo', () => {
        expect(extenderPulsos([1, 1.5, 2], 0.5, 3)).toEqual([
            0, 0.5, 1, 1.5, 2, 2.5,
        ]);
    });

    it('el tiempo fuerte cae donde cambian los acordes', () => {
        const pulsos = Array.from({ length: 16 }, (_, i) => i * 0.5);
        // Cambios en los pulsos 1, 5, 9 y 13: el compás empieza en el pulso 1
        const segmentos: Segmento[] = [
            { acorde: 'C', inicio: 0, fin: 0.5, confianza: 1 },
            { acorde: 'G', inicio: 0.5, fin: 2.5, confianza: 1 },
            { acorde: 'Am', inicio: 2.5, fin: 4.5, confianza: 1 },
            { acorde: 'F', inicio: 4.5, fin: 6.5, confianza: 1 },
            { acorde: 'C', inicio: 6.5, fin: 8, confianza: 1 },
        ];
        expect(elegirTiempoFuerte(pulsos, segmentos, 0.5)).toBe(1);
    });

    it('acordesPorPulso elige el acorde que más suena en cada pulso', () => {
        const segmentos: Segmento[] = [
            { acorde: 'C', inicio: 0, fin: 1.2, confianza: 1 },
            { acorde: 'Am', inicio: 1.2, fin: 3, confianza: 1 },
        ];
        expect(acordesPorPulso(segmentos, [0, 1, 2], 3)).toEqual([
            'C',
            'Am',
            'Am',
        ]);
        expect(acordesPorPulso([], [0, 1], 2)).toEqual(['N', 'N']);
    });

    it('analizarMuestras devuelve acordes y ritmo juntos', () => {
        // Acordes con golpes encima, 120 BPM, cambio cada compás (2 s)
        const acordes = concatenar(
            acordeSintetico(['C4', 'E4', 'G4'], 4),
            acordeSintetico(['A3', 'C4', 'E4'], 4),
        );
        const golpes = pistaGolpes(120, 8);
        const senal = acordes.map((v, i) => v + golpes[i] * 0.5);
        const resultado = analizarMuestras(senal, TASA);
        expect(Math.abs(resultado.ritmo.bpm - 120)).toBeLessThan(2);
        expect(
            resultado.ritmo.pulsos.every((t) => t < resultado.duracion),
        ).toBe(true);
        const celdas = acordesPorPulso(
            resultado.segmentos,
            resultado.ritmo.pulsos,
            resultado.duracion,
        );
        expect(celdas.slice(1, 7).every((a) => a === 'C')).toBe(true);
        expect(celdas.slice(9, 15).every((a) => a === 'Am')).toBe(true);
    });
});
