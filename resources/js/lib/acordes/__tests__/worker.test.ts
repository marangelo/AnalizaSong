import { describe, expect, it } from 'vite-plus/test';
import { procesarMensaje } from '../mensajes';
import type { MensajeAnalizar, MensajeWorker } from '../mensajes';
import { acordeSintetico, TASA } from './sintesis';

function ejecutar(mensaje: MensajeAnalizar): MensajeWorker[] {
    const recibidos: MensajeWorker[] = [];
    procesarMensaje(mensaje, (m) => recibidos.push(m));
    return recibidos;
}

describe('protocolo del worker', () => {
    it('envía progreso creciente y termina con el resultado', () => {
        const recibidos = ejecutar({
            tipo: 'analizar',
            id: 7,
            muestras: acordeSintetico(['C4', 'E4', 'G4'], 4),
            tasaMuestreo: TASA,
        });

        const progresos = recibidos.filter((m) => m.tipo === 'progreso');
        const final = recibidos.at(-1);

        expect(recibidos.every((m) => m.id === 7)).toBe(true);
        expect(progresos.length).toBeGreaterThan(1);
        expect(progresos.length).toBeLessThanOrEqual(101);
        const fracciones = progresos.map((m) =>
            m.tipo === 'progreso' ? m.fraccion : 0,
        );
        expect([...fracciones].sort((a, b) => a - b)).toEqual(fracciones);
        expect(fracciones.at(-1)).toBe(1);

        expect(final?.tipo).toBe('resultado');
        if (final?.tipo === 'resultado') {
            expect(final.resultado.segmentos.map((s) => s.acorde)).toContain(
                'C',
            );
        }
    });

    it('respeta las opciones enviadas', () => {
        const recibidos = ejecutar({
            tipo: 'analizar',
            id: 1,
            muestras: acordeSintetico(['A3', 'C4', 'E4'], 2),
            tasaMuestreo: TASA,
            opciones: { metodoSuavizado: 'mediana' },
        });
        const final = recibidos.at(-1);
        expect(
            final?.tipo === 'resultado' &&
                final.resultado.opciones.metodoSuavizado,
        ).toBe('mediana');
    });

    it('devuelve un mensaje de error si el análisis falla', () => {
        const recibidos = ejecutar({
            tipo: 'analizar',
            id: 3,
            muestras: acordeSintetico(['C4'], 1),
            tasaMuestreo: TASA,
            opciones: { tamVentana: 3000 },
        });
        expect(recibidos.at(-1)).toEqual({
            tipo: 'error',
            id: 3,
            mensaje: 'El tamaño de ventana debe ser potencia de 2',
        });
    });
});
