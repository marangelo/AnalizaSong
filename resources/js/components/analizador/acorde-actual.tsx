import { ChevronRight } from 'lucide-react';
import type { Segmento } from '@/lib/acordes';
import { SIN_ACORDE } from '@/lib/acordes';
import { cn } from '@/lib/utils';
import { estiloAcorde, nombreAccesible } from './utilidades';

interface Props {
    actual: Segmento | null;
    siguiente: Segmento | null;
    tiempo: number;
}

/** Acorde que suena ahora (grande) y el que viene, con cuenta regresiva. */
export function AcordeActual({ actual, siguiente, tiempo }: Props) {
    const acorde = actual?.acorde ?? SIN_ACORDE;
    const { clase, estilo } = estiloAcorde(acorde);
    const faltan = siguiente ? Math.max(0, siguiente.inicio - tiempo) : null;
    const estiloSiguiente = siguiente ? estiloAcorde(siguiente.acorde) : null;

    return (
        <div className="grid grid-cols-[1fr_auto] items-stretch gap-3">
            <div
                className={cn(
                    'flex min-h-32 flex-col justify-between rounded-2xl p-5 sm:min-h-40 sm:p-6',
                    clase,
                )}
                style={estilo}
            >
                <span className="text-xs font-medium tracking-wide uppercase opacity-80">
                    Ahora
                </span>
                {/* Se anuncia al cambiar, sin interrumpir al lector de pantalla */}
                <span
                    aria-live="polite"
                    aria-atomic
                    className="text-6xl leading-none font-semibold tracking-[-0.03em] sm:text-7xl"
                >
                    <span className="sr-only">
                        Acorde actual: {nombreAccesible(acorde)}
                    </span>
                    <span aria-hidden>
                        {acorde === SIN_ACORDE ? '—' : acorde}
                    </span>
                </span>
            </div>

            <div className="flex w-28 flex-col justify-between rounded-2xl border bg-card p-4 sm:w-36 sm:p-5">
                <span className="flex items-center gap-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    Sigue <ChevronRight aria-hidden className="size-3" />
                </span>
                {siguiente && estiloSiguiente ? (
                    <div>
                        <span
                            className={cn(
                                'inline-block rounded-lg px-2 py-0.5 text-3xl leading-tight font-semibold tracking-[-0.02em] sm:text-4xl',
                                estiloSiguiente.clase,
                            )}
                            style={estiloSiguiente.estilo}
                        >
                            <span className="sr-only">
                                Siguiente acorde:{' '}
                                {nombreAccesible(siguiente.acorde)}
                            </span>
                            <span aria-hidden>{siguiente.acorde}</span>
                        </span>
                        <span className="mt-1 block text-sm text-muted-foreground tabular-nums">
                            en {faltan!.toFixed(1)} s
                        </span>
                    </div>
                ) : (
                    <span className="text-sm text-muted-foreground">Fin</span>
                )}
            </div>
        </div>
    );
}
