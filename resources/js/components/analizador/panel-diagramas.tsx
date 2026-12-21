import { useMemo } from 'react';
import { posicionGuitarra, SIN_ACORDE } from '@/lib/acordes';
import type { Segmento } from '@/lib/acordes';
import { cn } from '@/lib/utils';
import { DiagramaGuitarra } from './diagrama-guitarra';

interface Props {
    /** Segmentos ya transpuestos (y con capo aplicado). */
    segmentos: readonly Segmento[];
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
 * Es una referencia fija: no cambia mientras suena la canción.
 */
export function PanelDiagramas({ segmentos, tamano }: Props) {
    const acordes = useMemo(() => {
        const vistos = new Set<string>();
        for (const s of segmentos) {
            if (s.acorde !== SIN_ACORDE) vistos.add(s.acorde);
        }
        return [...vistos];
    }, [segmentos]);

    if (acordes.length === 0) {
        return (
            <p className="text-sm text-muted-foreground">
                No se detectaron acordes.
            </p>
        );
    }

    return (
        <ul className={cn('grid gap-2', COLUMNAS[tamano])}>
            {acordes.map((acorde) => (
                <li
                    key={acorde}
                    className="flex flex-col items-center gap-1 px-1 pt-2 pb-1.5"
                >
                    {posicionGuitarra(acorde) !== null ? (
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
                    <span className="text-sm font-semibold">{acorde}</span>
                </li>
            ))}
        </ul>
    );
}
