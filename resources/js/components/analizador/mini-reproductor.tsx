import { Pause, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatearTiempo } from './utilidades';

interface Props {
    visible: boolean;
    reproduciendo: boolean;
    alAlternar: () => void;
    tiempo: number;
    duracion: number;
    acordeActual: string | null;
    acordeSiguiente: string | null;
}

/**
 * Barra translúcida fija abajo, visible solo cuando el reproductor principal
 * ya no está en pantalla (al bajar a los diagramas o la cuadrícula).
 */
export function MiniReproductor({
    visible,
    reproduciendo,
    alAlternar,
    tiempo,
    duracion,
    acordeActual,
    acordeSiguiente,
}: Props) {
    return (
        <div
            aria-hidden={!visible}
            inert={!visible}
            className={cn(
                'fixed inset-x-0 bottom-0 z-30 border-t material-barra pb-[env(safe-area-inset-bottom)] transition-[translate,opacity] duration-300 ease-out motion-reduce:transition-none',
                visible
                    ? 'translate-y-0 opacity-100'
                    : 'pointer-events-none translate-y-full opacity-0',
            )}
        >
            <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-2.5 sm:px-6">
                <Button
                    size="icon"
                    className="size-11 shrink-0 rounded-full active:scale-95 motion-reduce:active:scale-100"
                    onClick={alAlternar}
                    aria-label={reproduciendo ? 'Pausar' : 'Reproducir'}
                >
                    {reproduciendo ? (
                        <Pause className="size-5" />
                    ) : (
                        <Play className="ml-0.5 size-5" />
                    )}
                </Button>
                <div className="flex min-w-0 flex-1 items-baseline gap-3">
                    <span className="text-2xl font-semibold tracking-tight">
                        {acordeActual ?? '—'}
                    </span>
                    {acordeSiguiente && (
                        <span className="truncate text-sm text-muted-foreground">
                            luego {acordeSiguiente}
                        </span>
                    )}
                </div>
                <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                    {formatearTiempo(tiempo)} / {formatearTiempo(duracion)}
                </span>
            </div>
        </div>
    );
}
