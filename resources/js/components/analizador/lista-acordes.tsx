import { memo, useEffect, useRef } from 'react';
import type { Segmento } from '@/lib/acordes';
import { SIN_ACORDE } from '@/lib/acordes';
import { cn } from '@/lib/utils';
import { estiloAcorde, formatearTiempo, nombreAccesible } from './utilidades';

interface Props {
    segmentos: readonly Segmento[];
    indiceActual: number;
    alSaltar: (segundos: number) => void;
    /** Mantener visible el acorde actual mientras suena. */
    seguir: boolean;
}

/** Lista de acordes con su tiempo. Tocar uno salta a ese punto del audio. */
export const ListaAcordes = memo(function ListaAcordes({
    segmentos,
    indiceActual,
    alSaltar,
    seguir,
}: Props) {
    const contenedor = useRef<HTMLOListElement>(null);

    useEffect(() => {
        if (!seguir || indiceActual < 0) return;
        const lista = contenedor.current;
        const fila = lista?.querySelector<HTMLElement>(
            `[data-indice="${indiceActual}"]`,
        );
        if (!lista || !fila) return;
        // Solo desplaza la lista (no la página) y solo si la fila salió de la vista
        const margen = 48;
        const arriba = fila.offsetTop - lista.offsetTop;
        if (
            arriba < lista.scrollTop + margen ||
            arriba > lista.scrollTop + lista.clientHeight - margen
        ) {
            const reducido = window.matchMedia(
                '(prefers-reduced-motion: reduce)',
            ).matches;
            lista.scrollTo({
                top: arriba - lista.clientHeight / 3,
                behavior: reducido ? 'auto' : 'smooth',
            });
        }
    }, [indiceActual, seguir]);

    const visibles = segmentos
        .map((s, indice) => ({ s, indice }))
        .filter(({ s }) => s.acorde !== SIN_ACORDE);

    if (visibles.length === 0) {
        return (
            <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                No se encontraron acordes. Prueba con otra canción.
            </p>
        );
    }

    return (
        <ol
            ref={contenedor}
            aria-label="Acordes de la canción"
            className="max-h-[60vh] space-y-1 overflow-y-auto overscroll-contain rounded-xl lg:max-h-[calc(100vh-14rem)]"
        >
            {visibles.map(({ s, indice }) => {
                const activo = indice === indiceActual;
                const { clase, estilo } = estiloAcorde(s.acorde);
                return (
                    <li key={`${s.inicio}-${s.acorde}`} data-indice={indice}>
                        <button
                            type="button"
                            onClick={() => alSaltar(s.inicio)}
                            aria-current={activo ? 'true' : undefined}
                            aria-label={`${nombreAccesible(s.acorde)} en ${formatearTiempo(s.inicio, true)}`}
                            className={cn(
                                'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors duration-150 outline-none',
                                'focus-visible:ring-[3px] focus-visible:ring-ring/50 active:bg-accent',
                                activo ? 'bg-accent' : 'hover:bg-accent/60',
                            )}
                        >
                            <span className="w-12 shrink-0 text-sm text-muted-foreground tabular-nums">
                                {formatearTiempo(s.inicio, true)}
                            </span>
                            <span
                                className={cn(
                                    'min-w-14 rounded-md px-2 py-0.5 text-center font-semibold',
                                    clase,
                                )}
                                style={estilo}
                            >
                                {s.acorde}
                            </span>
                            {/* Confianza: barra corta con su valor para lectores de pantalla */}
                            <span
                                className="ml-auto flex items-center gap-2"
                                title={`Confianza ${Math.round(s.confianza * 100)} %`}
                            >
                                <span
                                    className="h-1 w-10 overflow-hidden rounded-full bg-muted"
                                    aria-hidden
                                >
                                    <span
                                        className="block h-full rounded-full bg-muted-foreground/60"
                                        style={{
                                            width: `${Math.round(s.confianza * 100)}%`,
                                        }}
                                    />
                                </span>
                                {activo && (
                                    <span
                                        className="size-2 rounded-full bg-foreground"
                                        aria-hidden
                                    />
                                )}
                            </span>
                        </button>
                    </li>
                );
            })}
        </ol>
    );
});
