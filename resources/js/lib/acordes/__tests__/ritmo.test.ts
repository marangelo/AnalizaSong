import { describe, expect, it } from 'vite-plus/test';
import { analizarMuestras } from '../analizador';
import {
    acordesPorPulso,
    analizarRitmo,
    elegirTiempoFuerte,
    pulsosDeRejilla,
} from '../ritmo';
import { permanenciasPorCompas, segmentosDePulsos } from '../sincronizar';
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
        const ritmo = analizarRitmo(senal, TASA);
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
        const ritmo = analizarRitmo(senal, TASA);
        expect(Math.abs(ritmo.bpm - 100)).toBeLessThan(2);
    });

    it('los pulsos cubren la canción completa', () => {
        // 3 s de silencio, golpes y 3 s de silencio
        const senal = concatenar(
            new Float32Array(3 * TASA),
            pistaGolpes(120, 10),
            new Float32Array(3 * TASA),
        );
        const { pulsos } = analizarRitmo(senal, TASA);
        expect(pulsos[0]).toBeLessThan(0.5);
        expect(pulsos[pulsos.length - 1]).toBeGreaterThan(15);
        // Siempre crecientes
        pulsos.slice(1).forEach((t, i) => expect(t).toBeGreaterThan(pulsos[i]));
    });

    it('sin ritmo usa una cuadrícula fija de 120 BPM', () => {
        const ritmo = analizarRitmo(new Float32Array(5 * TASA), TASA);
        expect(ritmo.detectado).toBe(false);
        expect(ritmo.bpm).toBe(120);
        expect(ritmo.pulsos.length).toBeGreaterThanOrEqual(9);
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

    it('la rejilla es constante: todos los pulsos a la misma distancia', () => {
        const { pulsos } = analizarRitmo(pistaGolpes(120, 12, 0.3), TASA);
        const distancias = pulsos.slice(1).map((t, i) => t - pulsos[i]);
        expect(Math.max(...distancias) - Math.min(...distancias)).toBeLessThan(
            1e-6,
        );
    });

    it('pulsosDeRejilla cubre de 0 a la duración desde cualquier pulso', () => {
        const pulsos = pulsosDeRejilla(1.2, 0.5, 3);
        expect(pulsos.map((t) => Math.round(t * 100) / 100)).toEqual([
            0.2, 0.7, 1.2, 1.7, 2.2, 2.7,
        ]);
        // Un pulso en -0,01 s se ajusta a 0 en lugar de perderse
        expect(
            pulsosDeRejilla(0.49, 0.5, 1.6).map(
                (t) => Math.round(t * 100) / 100,
            ),
        ).toEqual([0, 0.49, 0.99, 1.49]);
    });

    it('elegirTiempoFuerte: la posición del compás donde cambian los acordes', () => {
        // Cambios en los pulsos 1, 5 y 9
        const etiquetas = [0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3];
        expect(elegirTiempoFuerte(etiquetas, 4)).toBe(1);
        // Los cambios desde o hacia "sin acorde" (-1) no cuentan
        expect(elegirTiempoFuerte([-1, -1, 0, 0, 0, 0], 4)).toBe(0);
    });

    it('cambiar de acorde cuesta menos al empezar el compás', () => {
        expect([...permanenciasPorCompas(6, 1, 4)]).toEqual(
            [0.8, 0.5, 0.8, 0.7, 0.8, 0.5].map((v) => Math.fround(v)),
        );
    });

    it('segmentosDePulsos une pulsos iguales y empieza en 0', () => {
        const plantillas = [
            {
                nombre: 'C',
                raiz: 0,
                tipo: 'mayor' as const,
                vector: new Float32Array(12),
            },
            {
                nombre: 'Am',
                raiz: 9,
                tipo: 'menor' as const,
                vector: new Float32Array(12),
            },
        ];
        const segmentos = segmentosDePulsos(
            Int32Array.from([0, 0, 1, 1, -1]),
            Float32Array.from([0.9, 0.7, 0.8, 0.8, 0]),
            plantillas,
            [0.2, 0.7, 1.2, 1.7, 2.2],
            2.5,
        );
        expect(
            segmentos.map((s) => [
                s.acorde,
                s.inicio,
                s.fin,
                Math.round(s.confianza * 10) / 10,
            ]),
        ).toEqual([
            ['C', 0, 1.2, 0.8],
            ['Am', 1.2, 2.2, 0.8],
            ['N', 2.2, 2.5, 0],
        ]);
    });

    it('los cambios de acorde caen al inicio del compás, sobre un pulso', () => {
        // 120 BPM con anacrusa de un pulso (0,5 s): los compases empiezan
        // en 0,5 / 2,5 / 4,5... y ahí cambia el acorde
        const golpes = pistaGolpes(120, 12.5);
        const acordes = concatenar(
            acordeSintetico(['C4', 'E4', 'G4'], 2.5),
            acordeSintetico(['A3', 'C4', 'E4'], 2),
            acordeSintetico(['F3', 'A3', 'C4'], 2),
            acordeSintetico(['G3', 'B3', 'D4'], 2),
            acordeSintetico(['C4', 'E4', 'G4'], 2),
            acordeSintetico(['A3', 'C4', 'E4'], 2),
        );
        const senal = acordes.map((v, i) => v + 0.5 * golpes[i]);
        const { segmentos, ritmo } = analizarMuestras(senal, TASA);
        const conAcorde = segmentos.filter((s) => s.acorde !== 'N');
        expect(conAcorde.map((s) => s.acorde)).toEqual([
            'C',
            'Am',
            'F',
            'G',
            'C',
            'Am',
        ]);
        // Cada cambio cae exactamente en un pulso y a ±1 pulso del real
        for (const [i, s] of conAcorde.slice(1).entries()) {
            expect(ritmo.pulsos).toContain(s.inicio);
            expect(Math.abs(s.inicio - (2.5 + 2 * i))).toBeLessThan(0.3);
        }
        // Y esos pulsos son los primeros de su compás
        for (const s of conAcorde.slice(1)) {
            const indice = ritmo.pulsos.indexOf(s.inicio);
            expect(
                (indice - ritmo.primerTiempoFuerte) % ritmo.pulsosPorCompas,
            ).toBe(0);
        }
    });

    it('detecta cambios a mitad de compás (D → G en el pulso 3), con ruido', () => {
        // 120 BPM, compases de 2 s: | C C C C | D D G G | Am Am Am Am | ...
        const golpes = pistaGolpes(120, 10);
        const acordes = concatenar(
            acordeSintetico(['C4', 'E4', 'G4'], 2),
            acordeSintetico(['D4', 'F#4', 'A4'], 1),
            acordeSintetico(['G3', 'B3', 'D4'], 1),
            acordeSintetico(['A3', 'C4', 'E4'], 2),
            acordeSintetico(['F3', 'A3', 'C4'], 1),
            acordeSintetico(['G3', 'B3', 'D4'], 1),
            acordeSintetico(['C4', 'E4', 'G4'], 2),
        );
        // Con ruido de fondo: la evidencia de cada pulso es más débil
        const senal = agregarRuido(
            acordes.map((v, i) => v + 0.5 * golpes[i]),
            0.2,
            4,
        );
        const { segmentos } = analizarMuestras(senal, TASA);
        const conAcorde = segmentos.filter((s) => s.acorde !== 'N');
        expect(conAcorde.map((s) => s.acorde)).toEqual([
            'C',
            'D',
            'G',
            'Am',
            'F',
            'G',
            'C',
        ]);
        // Cada cambio en su pulso real (±50 ms)
        const reales = [2, 3, 4, 6, 7, 8];
        conAcorde.slice(1).forEach((s, i) => {
            expect(Math.abs(s.inicio - reales[i])).toBeLessThan(0.05);
        });
    });
});
