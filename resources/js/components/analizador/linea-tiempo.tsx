import { memo, useRef } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { Segmento } from '@/lib/acordes';
import { SIN_ACORDE } from '@/lib/acordes';
import { cn } from '@/lib/utils';
import { estiloAcorde, formatearTiempo, nombreAccesible } from './utilidades';

/** Píxeles por segundo del carril de detalle. */
const PX_POR_SEGUNDO = 56;
/** Movimiento mínimo (px) antes de tratar el gesto como arrastre y no como toque. */
const UMBRAL_ARRASTRE = 6;

interface PropsBloques {
    segmentos: readonly Segmento[];
    indiceActual: number;
    /** Posición = segundos × factor, en la unidad indicada (px o %). */
    factor: number;
    unidad: 'px' | '%';
    conEtiquetas: boolean;
}

/** Bloques de color; memorizados porque solo cambian con el acorde actual. */
const Bloques = memo(function Bloques({
    segmentos,
    indiceActual,
    factor,
    unidad,
    conEtiquetas,
}: PropsBloques) {
    return segmentos.map((s, i) => {
        const { clase, estilo } = estiloAcorde(s.acorde);
        const activo = i === indiceActual;
        return (
            <div
                key={`${s.inicio}-${s.acorde}`}
                className={cn(
                    'absolute inset-y-0 flex items-center overflow-hidden border-r border-background/60 transition-[filter,box-shadow] duration-150',
                    clase,
                    activo && 'z-10 shadow-[inset_0_0_0_2px_currentColor]',
                    !activo && indiceActual >= 0 && 'saturate-[0.8]',
                )}
                style={{
                    ...estilo,
                    left: `${s.inicio * factor}${unidad}`,
                    width: `${(s.fin - s.inicio) * factor}${unidad}`,
                }}
            >
                {conEtiquetas && s.acorde !== SIN_ACORDE && (
                    <span className="truncate px-2 text-sm font-semibold tracking-tight">
                        {s.acorde}
                    </span>
                )}
            </div>
        );
    });
});

interface Props {
    segmentos: readonly Segmento[];
    duracion: number;
    tiempo: number;
    indiceActual: number;
    alSaltar: (segundos: number) => void;
}

/**
 * Carril de detalle: el cursor queda fijo y los acordes pasan por debajo
 * mientras suena. Se puede arrastrar (1:1 con el dedo) para moverse.
 */
export function CarrilAcordes({
    segmentos,
    duracion,
    tiempo,
    indiceActual,
    alSaltar,
}: Props) {
    const gesto = useRef<{
        x: number;
        tiempo: number;
        arrastrando: boolean;
    } | null>(null);

    const alPresionar = (e: PointerEvent<HTMLDivElement>) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        gesto.current = { x: e.clientX, tiempo, arrastrando: false };
    };

    const alMover = (e: PointerEvent<HTMLDivElement>) => {
        const g = gesto.current;
        if (!g) return;
        const dx = e.clientX - g.x;
        if (!g.arrastrando && Math.abs(dx) < UMBRAL_ARRASTRE) return;
        g.arrastrando = true;
        // Arrastrar a la izquierda avanza (el contenido sigue al dedo)
        alSaltar(
            Math.min(duracion, Math.max(0, g.tiempo - dx / PX_POR_SEGUNDO)),
        );
    };

    const alSoltar = (e: PointerEvent<HTMLDivElement>) => {
        const g = gesto.current;
        gesto.current = null;
        if (!g || g.arrastrando) return;
        // Toque sin arrastre: saltar al punto tocado
        const caja = e.currentTarget.getBoundingClientRect();
        const cursor = caja.left + caja.width * 0.25;
        alSaltar(
            Math.min(
                duracion,
                Math.max(0, tiempo + (e.clientX - cursor) / PX_POR_SEGUNDO),
            ),
        );
    };

    return (
        <div
            className="relative h-20 cursor-grab touch-pan-y overflow-hidden rounded-xl bg-muted select-none active:cursor-grabbing"
            onPointerDown={alPresionar}
            onPointerMove={alMover}
            onPointerUp={alSoltar}
            onPointerCancel={() => (gesto.current = null)}
            aria-hidden
        >
            <div
                className="absolute inset-y-0 left-1/4 will-change-transform"
                style={{
                    width: `${duracion * PX_POR_SEGUNDO}px`,
                    transform: `translate3d(${-tiempo * PX_POR_SEGUNDO}px, 0, 0)`,
                }}
            >
                <Bloques
                    segmentos={segmentos}
                    indiceActual={indiceActual}
                    factor={PX_POR_SEGUNDO}
                    unidad="px"
                    conEtiquetas
                />
            </div>
            {/* Cursor fijo al 25 %: deja ver más de lo que viene que de lo que pasó */}
            <div className="pointer-events-none absolute inset-y-0 left-1/4 z-20 w-0.5 -translate-x-1/2 bg-foreground" />
            <div className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-muted to-transparent" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-muted to-transparent" />
        </div>
    );
}

/**
 * Vista general de toda la canción. Funciona como un slider accesible:
 * clic/arrastre para saltar y flechas del teclado.
 */
export function LineaTiempo({
    segmentos,
    duracion,
    tiempo,
    indiceActual,
    alSaltar,
}: Props) {
    const fraccion = duracion ? Math.min(1, tiempo / duracion) : 0;

    const tiempoEn = (e: PointerEvent<HTMLDivElement>) => {
        const caja = e.currentTarget.getBoundingClientRect();
        return (
            Math.min(1, Math.max(0, (e.clientX - caja.left) / caja.width)) *
            duracion
        );
    };

    const alTeclado = (e: KeyboardEvent<HTMLDivElement>) => {
        const actual = segmentos[indiceActual];
        const acciones: Record<string, () => number | undefined> = {
            ArrowLeft: () => tiempo - 5,
            ArrowRight: () => tiempo + 5,
            Home: () => 0,
            End: () => duracion,
            // Re Pág / Av Pág: acorde anterior / siguiente
            PageUp: () =>
                segmentos[
                    Math.max(
                        0,
                        indiceActual -
                            (actual && tiempo - actual.inicio < 1 ? 1 : 0),
                    )
                ]?.inicio,
            PageDown: () => segmentos[indiceActual + 1]?.inicio,
        };
        const destino = acciones[e.key]?.();
        if (destino === undefined) return;
        e.preventDefault();
        alSaltar(Math.min(duracion, Math.max(0, destino)));
    };

    const actual = segmentos[indiceActual];

    return (
        <div
            role="slider"
            tabIndex={0}
            aria-label="Posición en la canción"
            aria-valuemin={0}
            aria-valuemax={Math.round(duracion)}
            aria-valuenow={Math.round(tiempo)}
            aria-valuetext={`${formatearTiempo(tiempo)} de ${formatearTiempo(duracion)}${actual ? `, ${nombreAccesible(actual.acorde)}` : ''}`}
            onKeyDown={alTeclado}
            onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                alSaltar(tiempoEn(e));
            }}
            onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId))
                    alSaltar(tiempoEn(e));
            }}
            className="group relative h-6 cursor-pointer touch-none rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
            <div className="absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 overflow-hidden rounded-md transition-[height] duration-150 group-hover:h-4 group-active:h-4">
                <Bloques
                    segmentos={segmentos}
                    indiceActual={indiceActual}
                    factor={duracion ? 100 / duracion : 0}
                    unidad="%"
                    conEtiquetas={false}
                />
            </div>
            <div
                className="pointer-events-none absolute inset-y-0"
                // left (no translate de una capa de ancho completo): esa capa
                // se salía del contenedor y provocaba scroll horizontal
                style={{ left: `${fraccion * 100}%` }}
            >
                <div className="h-full w-1 -translate-x-1/2 rounded-full bg-foreground shadow-[0_0_0_2px_var(--background)]" />
            </div>
        </div>
    );
}
