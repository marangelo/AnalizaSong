import type { KeyboardEvent, PointerEvent } from 'react';
import { cn } from '@/lib/utils';
import { formatearTiempo } from './utilidades';

interface Props {
    tiempo: number;
    duracion: number;
    alSaltar: (segundos: number) => void;
    /** Texto extra para lectores de pantalla (p. ej. el acorde actual). */
    detalle?: string;
    className?: string;
}

/** Barra de progreso de la canción: se arrastra o se usa con las flechas. */
export function BarraProgreso({
    tiempo,
    duracion,
    alSaltar,
    detalle,
    className,
}: Props) {
    const fraccion = duracion ? Math.min(1, Math.max(0, tiempo / duracion)) : 0;

    const tiempoEn = (e: PointerEvent<HTMLDivElement>) => {
        const caja = e.currentTarget.getBoundingClientRect();
        return (
            Math.min(1, Math.max(0, (e.clientX - caja.left) / caja.width)) *
            duracion
        );
    };

    const alTeclado = (e: KeyboardEvent<HTMLDivElement>) => {
        const destinos: Record<string, number> = {
            ArrowLeft: tiempo - 5,
            ArrowDown: tiempo - 5,
            ArrowRight: tiempo + 5,
            ArrowUp: tiempo + 5,
            PageDown: tiempo - 30,
            PageUp: tiempo + 30,
            Home: 0,
            End: duracion,
        };
        if (!(e.key in destinos)) return;
        e.preventDefault();
        alSaltar(Math.min(duracion, Math.max(0, destinos[e.key])));
    };

    return (
        <div
            role="slider"
            tabIndex={0}
            aria-label="Posición en la canción"
            aria-valuemin={0}
            aria-valuemax={Math.round(duracion)}
            aria-valuenow={Math.round(tiempo)}
            aria-valuetext={`${formatearTiempo(tiempo)} de ${formatearTiempo(duracion)}${detalle ? `, ${detalle}` : ''}`}
            onKeyDown={alTeclado}
            onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                alSaltar(tiempoEn(e));
            }}
            onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId))
                    alSaltar(tiempoEn(e));
            }}
            className={cn(
                'group relative h-6 cursor-pointer touch-none rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                className,
            )}
        >
            <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-muted transition-[height] duration-150 group-hover:h-2">
                <div
                    className="h-full rounded-full bg-foreground"
                    style={{ width: `${fraccion * 100}%` }}
                />
            </div>
            <div
                className="pointer-events-none absolute top-1/2"
                style={{ left: `${fraccion * 100}%` }}
            >
                <div className="size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground opacity-0 shadow-[0_0_0_3px_var(--background)] transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 group-active:opacity-100" />
            </div>
        </div>
    );
}
