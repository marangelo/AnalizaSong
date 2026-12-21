import { useMemo } from 'react';
import type { CSSProperties } from 'react';
import { posicionGuitarra, SIN_ACORDE } from '@/lib/acordes';
import type { Segmento } from '@/lib/acordes';
import { cn } from '@/lib/utils';
import { DiagramaGuitarra } from './diagrama-guitarra';
import { nombreAccesible } from './utilidades';

interface Props {
    /** Segmentos ya transpuestos (y con capo aplicado). */
    segmentos: readonly Segmento[];
    acordeActual: string | null;
    /** El que suena después (se marca con borde punteado). */
    acordeSiguiente: string | null;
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
    acordeSiguiente,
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
                const sigue = !actual && acorde === acordeSiguiente;
                const conDiagrama = posicionGuitarra(acorde) !== null;
                return (
                    <li key={acorde}>
                        <button
                            type="button"
                            onClick={() => saltarAlSiguiente(acorde)}
                            aria-current={actual ? 'true' : undefined}
                            aria-label={`${nombreAccesible(acorde)}${actual ? ' (suena ahora)' : sigue ? ' (sigue)' : ''}: ir a la siguiente vez que suena`}
                            style={
                                actual
                                    ? ({
                                          '--diagrama-hueco':
                                              'var(--foreground)',
                                      } as CSSProperties)
                                    : undefined
                            }
                            className={cn(
                                'flex w-full flex-col items-center gap-1 rounded-xl px-1 pt-2 pb-1.5 transition-colors duration-150 outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none',
                                actual &&
                                    'bg-foreground text-background shadow-md hover:bg-foreground',
                                sigue &&
                                    'outline-2 outline-offset-[-2px] outline-foreground/35 outline-dashed',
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
                            {/* Siempre ocupa su línea: las tarjetas no saltan */}
                            <span
                                aria-hidden
                                className={cn(
                                    'text-[10px] leading-none font-medium tracking-wide uppercase',
                                    actual
                                        ? 'text-background/80'
                                        : 'text-muted-foreground',
                                    !actual && !sigue && 'invisible',
                                )}
                            >
                                {actual ? 'Suena' : 'Sigue'}
                            </span>
                        </button>
                    </li>
                );
            })}
        </ul>
    );
}
