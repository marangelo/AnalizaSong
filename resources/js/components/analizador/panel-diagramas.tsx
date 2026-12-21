import { useMemo } from 'react';
import { posicionGuitarra, SIN_ACORDE } from '@/lib/acordes';
import type { Segmento } from '@/lib/acordes';
import { cn } from '@/lib/utils';
import { DiagramaGuitarra } from './diagrama-guitarra';
import { nombreAccesible } from './utilidades';

interface Props {
    /** Segmentos ya transpuestos (y con capo aplicado). */
    segmentos: readonly Segmento[];
    acordeActual: string | null;
    tiempo: number;
    alSaltar: (segundos: number) => void;
    /** 0 = pequeño, 1 = normal, 2 = grande. */
    tamano: number;
}

const ANCHO = ['w-16', 'w-20', 'w-28'];
const COLUMNAS = [
    'grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))]',
    'grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))]',
    'grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))]',
];

/**
 * Los acordes de la canción en guitarra, en el orden en que aparecen.
 * Tocar uno salta a su siguiente aparición.
 */
export function PanelDiagramas({
    segmentos,
    acordeActual,
    tiempo,
    alSaltar,
    tamano,
}: Props) {
    const acordes = useMemo(() => {
        const vistos = new Set<string>();
        for (const s of segmentos) {
            if (s.acorde !== SIN_ACORDE) vistos.add(s.acorde);
        }
        return [...vistos];
    }, [segmentos]);

    const saltarAlSiguiente = (acorde: string) => {
        const siguiente =
            segmentos.find((s) => s.acorde === acorde && s.inicio > tiempo) ??
            segmentos.find((s) => s.acorde === acorde);
        if (siguiente) alSaltar(siguiente.inicio);
    };

    if (acordes.length === 0) {
        return (
            <p className="text-sm text-muted-foreground">
                No se detectaron acordes.
            </p>
        );
    }

    return (
        <ul className={cn('grid gap-2', COLUMNAS[tamano])}>
            {acordes.map((acorde) => {
                const actual = acorde === acordeActual;
                const conDiagrama = posicionGuitarra(acorde) !== null;
                return (
                    <li key={acorde}>
                        <button
                            type="button"
                            onClick={() => saltarAlSiguiente(acorde)}
                            aria-current={actual ? 'true' : undefined}
                            aria-label={`${nombreAccesible(acorde)}: ir a la siguiente vez que suena`}
                            className={cn(
                                'flex w-full flex-col items-center gap-1 rounded-xl px-1 pt-2 pb-1.5 transition-colors outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50',
                                actual &&
                                    'bg-accent ring-2 ring-foreground/70 hover:bg-accent',
                            )}
                        >
                            {conDiagrama ? (
                                <DiagramaGuitarra
                                    acorde={acorde}
                                    className={ANCHO[tamano]}
                                />
                            ) : (
                                <span
                                    className={cn(
                                        'flex aspect-[86/82] items-center justify-center text-xs text-muted-foreground',
                                        ANCHO[tamano],
                                    )}
                                >
                                    Sin diagrama
                                </span>
                            )}
                            <span className="text-sm font-semibold">
                                {acorde}
                            </span>
                        </button>
                    </li>
                );
            })}
        </ul>
    );
}
