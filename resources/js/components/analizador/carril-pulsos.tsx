import { memo, useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import {
    formatearTiempo,
    mostrarAcordeEnCelda,
    nombreAccesible,
} from './utilidades';

interface Props {
    /** Acorde (ya transpuesto) de cada pulso. */
    celdas: readonly string[];
    pulsos: readonly number[];
    primerTiempoFuerte: number;
    pulsosPorCompas: number;
    /** Pulso que está sonando (-1 antes del primero). */
    indiceActual: number;
    /** Si es true, la fila se desplaza sola para seguir el pulso actual. */
    seguir: boolean;
    alSaltar: (segundos: number) => void;
    className?: string;
}

/** Ancho de cada celda en px (también en la clase w-14). */
const ANCHO_CELDA = 56;
/** El pulso actual queda a esta fracción del ancho visible. */
const POSICION_LECTURA = 0.25;

/**
 * Celdas fijas (no cambian con el tiempo): memorizadas para que solo se
 * vuelva a pintar el resaltado del pulso actual.
 */
const Celdas = memo(function Celdas({
    celdas,
    pulsos,
    primerTiempoFuerte,
    pulsosPorCompas,
    alSaltar,
}: Omit<Props, 'indiceActual' | 'seguir' | 'className'>) {
    return celdas.map((acorde, i) => {
        const inicioCompas =
            i >= primerTiempoFuerte &&
            (i - primerTiempoFuerte) % pulsosPorCompas === 0;
        const conNombre = mostrarAcordeEnCelda(celdas, i);
        return (
            <button
                key={i}
                type="button"
                tabIndex={-1}
                data-pulso={i}
                onClick={() => alSaltar(pulsos[i])}
                aria-label={`${formatearTiempo(pulsos[i])}: ${nombreAccesible(acorde)}`}
                className={cn(
                    'relative h-14 w-14 shrink-0 border-l border-background bg-muted text-left text-lg font-semibold tracking-tight transition-colors hover:bg-accent',
                    inicioCompas &&
                        'before:absolute before:inset-y-0 before:-left-px before:w-1 before:rounded-full before:bg-foreground/60',
                )}
            >
                {conNombre && <span className="pl-2.5">{acorde}</span>}
            </button>
        );
    });
});

/**
 * Fila horizontal de pulsos: una celda por pulso, línea gruesa al empezar
 * cada compás y el nombre del acorde solo cuando cambia. El pulso actual se
 * resalta y la fila se desplaza para mantenerlo a la vista.
 */
export function CarrilPulsos({
    celdas,
    pulsos,
    primerTiempoFuerte,
    pulsosPorCompas,
    indiceActual,
    seguir,
    alSaltar,
    className,
}: Props) {
    const contenedorRef = useRef<HTMLDivElement>(null);
    // Si el usuario desplaza la fila a mano, se deja de seguir un momento
    const ultimoGestoRef = useRef(0);

    useEffect(() => {
        const contenedor = contenedorRef.current;
        if (!contenedor || indiceActual < 0) return;
        if (seguir && Date.now() - ultimoGestoRef.current < 3000) return;
        const destino =
            indiceActual * ANCHO_CELDA -
            contenedor.clientWidth * POSICION_LECTURA;
        const reducirMovimiento = window.matchMedia(
            '(prefers-reduced-motion: reduce)',
        ).matches;
        contenedor.scrollTo({
            left: Math.max(0, destino),
            behavior: seguir && !reducirMovimiento ? 'smooth' : 'auto',
        });
    }, [indiceActual, seguir]);

    const marcarGesto = () => {
        ultimoGestoRef.current = Date.now();
    };

    return (
        <div
            ref={contenedorRef}
            role="group"
            aria-label="Acordes por pulso"
            onWheel={marcarGesto}
            onTouchStart={marcarGesto}
            onPointerDown={marcarGesto}
            className={cn(
                'relative [scrollbar-width:none] overflow-x-auto overscroll-x-contain [&::-webkit-scrollbar]:hidden',
                className,
            )}
        >
            <div
                className="relative flex"
                style={{ width: celdas.length * ANCHO_CELDA }}
            >
                <Celdas
                    celdas={celdas}
                    pulsos={pulsos}
                    primerTiempoFuerte={primerTiempoFuerte}
                    pulsosPorCompas={pulsosPorCompas}
                    alSaltar={alSaltar}
                />
                {indiceActual >= 0 && (
                    <div
                        aria-hidden
                        className="pointer-events-none absolute inset-y-0 flex w-14 items-center bg-foreground pl-2.5 text-lg font-semibold tracking-tight text-background"
                        style={{ left: indiceActual * ANCHO_CELDA }}
                    >
                        {celdas[indiceActual] !== 'N' && celdas[indiceActual]}
                    </div>
                )}
            </div>
        </div>
    );
}
