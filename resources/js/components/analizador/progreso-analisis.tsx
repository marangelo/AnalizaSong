import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { EstadoAnalisis } from '@/hooks/use-analizador-acordes';
import { cn } from '@/lib/utils';

const PASOS = [
    { id: 'decodificando', titulo: 'Leyendo el audio' },
    { id: 'analizando', titulo: 'Buscando acordes' },
] as const;

interface Props {
    estado: EstadoAnalisis;
    progreso: number;
    nombreArchivo: string;
    alCancelar: () => void;
}

export function ProgresoAnalisis({
    estado,
    progreso,
    nombreArchivo,
    alCancelar,
}: Props) {
    const pasoActual = PASOS.findIndex((p) => p.id === estado);

    return (
        <section
            aria-labelledby="titulo-progreso"
            className="rounded-2xl border bg-card p-6 sm:p-8"
        >
            <p
                className="truncate text-sm text-muted-foreground"
                title={nombreArchivo}
            >
                {nombreArchivo}
            </p>
            <h2
                id="titulo-progreso"
                className="mt-1 text-xl font-semibold tracking-tight"
            >
                Analizando…
            </h2>

            <div className="mt-6 flex items-baseline justify-between gap-4">
                <ol
                    className="flex flex-wrap gap-x-4 gap-y-1 text-sm"
                    aria-label="Pasos del análisis"
                >
                    {PASOS.map((paso, i) => {
                        const hecho = i < pasoActual;
                        const activo = i === pasoActual;
                        return (
                            <li
                                key={paso.id}
                                aria-current={activo ? 'step' : undefined}
                                className={cn(
                                    'flex items-center gap-1.5',
                                    activo
                                        ? 'font-medium text-foreground'
                                        : 'text-muted-foreground',
                                )}
                            >
                                {hecho ? (
                                    <Check aria-hidden className="size-4" />
                                ) : (
                                    <span
                                        aria-hidden
                                        className="w-4 text-center tabular-nums"
                                    >
                                        {i + 1}
                                    </span>
                                )}
                                {paso.titulo}
                            </li>
                        );
                    })}
                </ol>
                <span
                    className="text-2xl font-semibold tracking-tight tabular-nums"
                    aria-hidden
                >
                    {progreso}%
                </span>
            </div>

            <div
                role="progressbar"
                aria-label="Progreso del análisis"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progreso}
                className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
            >
                <div
                    className="h-full origin-left rounded-full bg-primary transition-transform duration-200 ease-out motion-reduce:transition-none"
                    style={{ transform: `scaleX(${progreso / 100})` }}
                />
            </div>

            <p className="mt-4 text-sm text-muted-foreground">
                Todo se procesa en tu navegador: el audio no se sube a ningún
                servidor.
            </p>

            <Button
                variant="outline"
                className="mt-6 h-11 w-full sm:w-auto"
                onClick={alCancelar}
            >
                Cancelar
            </Button>
        </section>
    );
}
