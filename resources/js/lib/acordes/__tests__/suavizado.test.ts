import { describe, expect, it } from 'vite-plus/test';
import { clasificarVentanas, INDICE_SIN_ACORDE } from '../clasificador';
import { filtroMediana, viterbi } from '../suavizado';
import { filaUnoCaliente } from './sintesis';

const COLUMNAS = 24;
const UMBRALES = { umbralEnergia: 0.001, umbralSimilitud: 0.55 };

/** Secuencia verdadera: 40 ventanas de 0, 40 de 7, 40 de 9. */
const VERDAD = [
    ...Array(40).fill(0),
    ...Array(40).fill(7),
    ...Array(40).fill(9),
];

/** Cambia una de cada ~8 ventanas por un acorde aleatorio (ruido reproducible). */
function etiquetasConRuido(semilla = 7): number[] {
    let estado = semilla;
    const aleatorio = () => {
        estado = (estado * 1664525 + 1013904223) >>> 0;
        return estado / 0xffffffff;
    };
    return VERDAD.map((e, i) => {
        // Ruido aislado: nunca dos ventanas seguidas
        if (i % 8 === 3 && aleatorio() < 0.9)
            return Math.floor(aleatorio() * COLUMNAS);
        return e;
    });
}

function aSimilitudes(etiquetas: readonly number[]): Float32Array[] {
    return etiquetas.map((e) => filaUnoCaliente(COLUMNAS, e));
}

function errores(a: ArrayLike<number>, b: ArrayLike<number>): number {
    let n = 0;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++;
    return n;
}

const energias = new Float32Array(VERDAD.length).fill(0.1);

describe('secuencias con ruido', () => {
    const ruidosa = etiquetasConRuido();
    const similitudes = aSimilitudes(ruidosa);
    const sinSuavizar = clasificarVentanas(
        similitudes,
        energias,
        UMBRALES.umbralEnergia,
        UMBRALES.umbralSimilitud,
    ).etiquetas;

    it('la secuencia de prueba realmente tiene ruido', () => {
        expect(errores(sinSuavizar, VERDAD)).toBeGreaterThan(8);
    });

    it('el filtro de mediana elimina los acordes sueltos', () => {
        const suavizadas = filtroMediana(similitudes, 5);
        const etiquetas = clasificarVentanas(
            suavizadas,
            energias,
            UMBRALES.umbralEnergia,
            UMBRALES.umbralSimilitud,
        ).etiquetas;
        expect(errores(etiquetas, VERDAD)).toBe(0);
    });

    it('Viterbi elimina los acordes sueltos', () => {
        const etiquetas = viterbi(similitudes, energias, {
            ...UMBRALES,
            probabilidadPermanencia: 0.97,
        });
        expect(errores(etiquetas, VERDAD)).toBe(0);
    });

    it('Viterbi conserva cambios reales de acorde', () => {
        const etiquetas = viterbi(aSimilitudes(VERDAD), energias, {
            ...UMBRALES,
            probabilidadPermanencia: 0.97,
        });
        expect([...etiquetas]).toEqual(VERDAD);
    });

    it('Viterbi asigna N a las ventanas en silencio', () => {
        const silencios = energias.slice();
        silencios.fill(0, 50, 70);
        const etiquetas = viterbi(similitudes, silencios, {
            ...UMBRALES,
            probabilidadPermanencia: 0.97,
        });
        for (let t = 50; t < 70; t++)
            expect(etiquetas[t]).toBe(INDICE_SIN_ACORDE);
    });
});

describe('filtroMediana', () => {
    it('calcula la mediana por columna en una ventana deslizante', () => {
        const filas = [0.1, 0.9, 0.2, 0.8, 0.3].map((v) => Float32Array.of(v));
        const salida = filtroMediana(filas, 3).map((f) =>
            Number(f[0].toFixed(2)),
        );
        // Bordes: mediana de 2 valores = promedio
        expect(salida).toEqual([0.5, 0.2, 0.8, 0.3, 0.55]);
    });

    it('con tamaño 1 no cambia nada y con secuencia vacía devuelve vacío', () => {
        const filas = [Float32Array.of(0.3), Float32Array.of(0.7)];
        expect(filtroMediana(filas, 1)).toEqual(filas);
        expect(filtroMediana([], 5)).toEqual([]);
    });
});
