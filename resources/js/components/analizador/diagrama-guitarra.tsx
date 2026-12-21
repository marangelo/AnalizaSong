import { memo } from 'react';
import { posicionGuitarra, trasteInicial } from '@/lib/acordes';
import { cn } from '@/lib/utils';
import { nombreAccesible } from './utilidades';

const CUERDAS = 6;
const FILAS = 4;
const SEPARACION_CUERDAS = 12;
const ALTO_FILA = 15;
const IZQUIERDA = 16;
const ARRIBA = 18;
const ANCHO = IZQUIERDA + SEPARACION_CUERDAS * (CUERDAS - 1) + 10;
const ALTO = ARRIBA + ALTO_FILA * FILAS + 4;

const xCuerda = (c: number) => IZQUIERDA + c * SEPARACION_CUERDAS;
const yCentroFila = (f: number) => ARRIBA + f * ALTO_FILA + ALTO_FILA / 2;

interface Props {
    acorde: string;
    className?: string;
}

/**
 * Diagrama de guitarra: cuerdas verticales (6.ª a la izquierda), trastes
 * horizontales, puntos con el número de dedo y cejilla. Usa `currentColor`,
 * así que hereda el color del texto (claro/oscuro). Los números de dedo usan
 * `--diagrama-hueco` (por defecto el fondo) para verse sobre los puntos.
 */
export const DiagramaGuitarra = memo(function DiagramaGuitarra({
    acorde,
    className,
}: Props) {
    const posicion = posicionGuitarra(acorde);
    if (!posicion) return null;

    const base = trasteInicial(posicion, FILAS);
    const { trastes, dedos, cejilla } = posicion;
    const fila = (traste: number) => traste - base;

    return (
        <svg
            viewBox={`0 0 ${ANCHO} ${ALTO}`}
            role="img"
            aria-label={`Diagrama de ${nombreAccesible(acorde)} en guitarra`}
            className={cn('h-auto', className)}
        >
            {/* Trastes; el primero es la cejuela si empieza en el traste 1 */}
            {Array.from({ length: FILAS + 1 }, (_, f) => (
                <line
                    key={`t${f}`}
                    x1={xCuerda(0)}
                    x2={xCuerda(CUERDAS - 1)}
                    y1={ARRIBA + f * ALTO_FILA}
                    y2={ARRIBA + f * ALTO_FILA}
                    stroke="currentColor"
                    strokeOpacity={f === 0 && base === 1 ? 1 : 0.35}
                    strokeWidth={f === 0 && base === 1 ? 3 : 1}
                    strokeLinecap="round"
                />
            ))}
            {Array.from({ length: CUERDAS }, (_, c) => (
                <line
                    key={`c${c}`}
                    x1={xCuerda(c)}
                    x2={xCuerda(c)}
                    y1={ARRIBA}
                    y2={ARRIBA + FILAS * ALTO_FILA}
                    stroke="currentColor"
                    strokeOpacity={0.45}
                    strokeWidth={1}
                />
            ))}

            {base > 1 && (
                <text
                    x={IZQUIERDA - 7}
                    y={yCentroFila(0) + 3}
                    textAnchor="end"
                    fontSize={9}
                    fill="currentColor"
                    fillOpacity={0.7}
                >
                    {base}
                </text>
            )}

            {/* Cuerdas al aire (○) y que no se tocan (×) */}
            {trastes.map((t, c) => {
                const x = xCuerda(c);
                if (t === 0) {
                    return (
                        <circle
                            key={`a${c}`}
                            cx={x}
                            cy={ARRIBA - 8}
                            r={3.2}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={1.2}
                        />
                    );
                }
                if (t === null) {
                    return (
                        <path
                            key={`x${c}`}
                            d={`M${x - 3} ${ARRIBA - 11}l6 6m0 -6l-6 6`}
                            stroke="currentColor"
                            strokeWidth={1.2}
                            strokeLinecap="round"
                        />
                    );
                }
                return null;
            })}

            {cejilla && (
                <g>
                    <rect
                        x={xCuerda(cejilla.desde) - 5}
                        y={yCentroFila(fila(cejilla.traste)) - 5}
                        width={
                            xCuerda(cejilla.hasta) - xCuerda(cejilla.desde) + 10
                        }
                        height={10}
                        rx={5}
                        fill="currentColor"
                    />
                    <text
                        x={xCuerda(cejilla.desde)}
                        y={yCentroFila(fila(cejilla.traste)) + 2.6}
                        textAnchor="middle"
                        fontSize={7}
                        fontWeight={600}
                        style={{
                            fill: 'var(--diagrama-hueco, var(--background))',
                        }}
                    >
                        1
                    </text>
                </g>
            )}

            {trastes.map((t, c) => {
                if (t === null || t === 0) return null;
                // Las cuerdas de la cejilla ya están dibujadas
                if (
                    cejilla &&
                    t === cejilla.traste &&
                    c >= cejilla.desde &&
                    c <= cejilla.hasta
                ) {
                    return null;
                }
                const cy = yCentroFila(fila(t));
                return (
                    <g key={`d${c}`}>
                        <circle
                            cx={xCuerda(c)}
                            cy={cy}
                            r={5.2}
                            fill="currentColor"
                        />
                        {dedos[c] > 0 && (
                            <text
                                x={xCuerda(c)}
                                y={cy + 2.6}
                                textAnchor="middle"
                                fontSize={7}
                                fontWeight={600}
                                style={{
                                    fill: 'var(--diagrama-hueco, var(--background))',
                                }}
                            >
                                {dedos[c]}
                            </text>
                        )}
                    </g>
                );
            })}
        </svg>
    );
});
