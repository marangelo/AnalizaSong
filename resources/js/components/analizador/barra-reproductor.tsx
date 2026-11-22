import { Pause, Play, RotateCcw, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatearTiempo } from './utilidades';

interface Props {
    reproduciendo: boolean;
    tiempo: number;
    duracion: number;
    alAlternar: () => void;
    alAdelantar: (segundos: number) => void;
    children: React.ReactNode;
}

/** Barra flotante (translúcida) con los controles de reproducción. */
export function BarraReproductor({
    reproduciendo,
    tiempo,
    duracion,
    alAlternar,
    alAdelantar,
    children,
}: Props) {
    return (
        <div className="sticky bottom-0 z-30 -mx-4 border-t material-barra px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:mx-0 sm:rounded-2xl sm:border">
            {children}
            <div className="mt-2 flex items-center gap-2">
                <span className="w-12 text-sm text-muted-foreground tabular-nums">
                    {formatearTiempo(tiempo)}
                </span>
                <div className="flex flex-1 items-center justify-center gap-2">
                    <Button
                        variant="ghost"
                        size="icon"
                        className="size-11 rounded-full"
                        onClick={() => alAdelantar(-5)}
                        aria-label="Retroceder 5 segundos"
                    >
                        <RotateCcw className="size-5" />
                    </Button>
                    <Button
                        size="icon"
                        className="size-14 rounded-full active:scale-95 motion-reduce:active:scale-100"
                        onClick={alAlternar}
                        aria-label={reproduciendo ? 'Pausar' : 'Reproducir'}
                    >
                        {reproduciendo ? (
                            <Pause className="size-6" />
                        ) : (
                            <Play className="ml-0.5 size-6" />
                        )}
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="size-11 rounded-full"
                        onClick={() => alAdelantar(5)}
                        aria-label="Adelantar 5 segundos"
                    >
                        <RotateCw className="size-5" />
                    </Button>
                </div>
                <span className="w-12 text-right text-sm text-muted-foreground tabular-nums">
                    {formatearTiempo(duracion)}
                </span>
            </div>
        </div>
    );
}
