import { memo, useEffect, useMemo, useRef } from 'react';
import { SIN_ACORDE } from '@/lib/acordes';
import { cn } from '@/lib/utils';
import {
    agruparCompases,
    formatearTiempo,
    nombreAccesible,
} from './utilidades';

interface Props {
    celdas: readonly string[];
    pulsos: readonly number[];
    primerTiempoFuerte: number;
    pulsosPorCompas: number;
    indiceActual: number;
    seguir: boolean;
    alSaltar: (segundos: number) => void;
    /** 0 = pequeño, 1 = normal, 2 = grande. */
    tamano: number;
}

const TEXTO = ['text-sm', 'text-base', 'text-xl'];
const ALTO = ['h-10', 'h-12', 'h-16'];

const Compases = memo(function Compases({
    celdas,
    pulsos,
    primerTiempoFuerte,
    pulsosPorCompas,
    alSaltar,
    tamano,
}: Omit<Props, 'indiceActual' | 'seguir'>) {
    const compases = useMemo(
        () =>
            agruparCompases(celdas.length, primerTiempoFuerte, pulsosPorCompas),
        [celdas.length, primerTiempoFuerte, pulsosPorCompas],
    );

    return compases.map((compas) => {
        const primero = compas.pulsos[0];
        const acordes = compas.pulsos.map((p) => celdas[p]);
        const resumen = [...new Set(acordes.filter((a) => a !== SIN_ACORDE))];
        return (
            <div
                key={primero}
                role="listitem"
                className="flex border-l-[3px] border-foreground/50 pl-px"
            >
                {compas.pulsos.map((p, k) => {
                    // En la cuadrícula se repite el acorde al inicio de cada compás
                    const conNombre =
                        celdas[p] !== SIN_ACORDE &&
                        (k === 0 || celdas[p] !== celdas[p - 1]);
                    return (
                        <button
                            key={p}
                            type="button"
                            data-pulso={p}
                            tabIndex={k === 0 ? 0 : -1}
                            onClick={() => alSaltar(pulsos[p])}
                            aria-label={
                                k === 0
                                    ? `Compás ${compas.numero || 'inicial'}, ${formatearTiempo(pulsos[p])}: ${resumen.map(nombreAccesible).join(', ') || 'sin acorde'}`
                                    : undefined
                            }
                            aria-hidden={k === 0 ? undefined : true}
                            className={cn(
                                'min-w-0 flex-1 truncate rounded-sm px-1.5 text-left font-semibold tracking-tight outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50',
                                ALTO[tamano],
                                TEXTO[tamano],
                            )}
                        >
                            {conNombre ? (
                                celdas[p]
                            ) : (
                                // Solo se ve cuando es el pulso actual
                                <span className="oculto invisible">
                                    {celdas[p] === SIN_ACORDE ? '' : celdas[p]}
                                </span>
                            )}
                        </button>
                    );
                })}
                {/* Relleno para que la anacrusa ocupe el ancho de un compás */}
                {Array.from(
                    { length: pulsosPorCompas - compas.pulsos.length },
                    (_, k) => (
                        <span key={`r${k}`} className="flex-1" />
                    ),
                )}
            </div>
        );
    });
});

/**
 * Toda la canción en compases (4 por fila en pantallas anchas, 2 en el
 * móvil). Cada compás es un botón que salta a su inicio.
 */
export function CuadriculaCompases(props: Props) {
    const { indiceActual, seguir } = props;
    const contenedorRef = useRef<HTMLDivElement>(null);

    // Resalta el pulso actual sin volver a pintar toda la cuadrícula
    useEffect(() => {
        const contenedor = contenedorRef.current;
        if (!contenedor) return;
        const anterior = contenedor.querySelector('[data-actual]');
        anterior?.removeAttribute('data-actual');
        const actual = contenedor.querySelector<HTMLElement>(
            `[data-pulso="${indiceActual}"]`,
        );
        if (!actual) return;
        actual.setAttribute('data-actual', '');
        if (seguir) {
            const caja = actual.getBoundingClientRect();
            if (caja.top < 120 || caja.bottom > window.innerHeight - 120) {
                actual.scrollIntoView({
                    block: 'center',
                    behavior: window.matchMedia(
                        '(prefers-reduced-motion: reduce)',
                    ).matches
                        ? 'auto'
                        : 'smooth',
                });
            }
        }
    }, [indiceActual, seguir, props.celdas, props.tamano]);

    return (
        <div
            ref={contenedorRef}
            role="list"
            aria-label="Cuadrícula de compases"
            className="grid grid-cols-2 gap-x-1 gap-y-3 sm:grid-cols-4 [&_[data-actual]]:bg-foreground [&_[data-actual]]:text-background [&_[data-actual]_.oculto]:visible"
        >
            <Compases {...props} />
        </div>
    );
}
