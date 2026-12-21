import {
    ChevronDown,
    ChevronUp,
    Ellipsis,
    Volume1,
    Volume2,
    VolumeX,
} from 'lucide-react';
import type { ReactNode } from 'react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { MetodoSuavizado, PreferenciaAlteracion } from '@/lib/acordes';
import { cn } from '@/lib/utils';

interface Props {
    volumen: number;
    alCambiarVolumen: (volumen: number) => void;
    velocidad: number;
    alCambiarVelocidad: (velocidad: number) => void;
    capo: number;
    alCambiarCapo: (capo: number) => void;
    semitonos: number;
    alCambiarSemitonos: (semitonos: number) => void;
    preferencia: PreferenciaAlteracion;
    alCambiarPreferencia: (preferencia: PreferenciaAlteracion) => void;
    metodo: MetodoSuavizado;
    alCambiarMetodo: (metodo: MetodoSuavizado) => void;
    className?: string;
}

/** Herramienta de la barra: controles arriba y nombre abajo. */
function Herramienta({
    etiqueta,
    id,
    children,
}: {
    etiqueta: string;
    id: string;
    children: ReactNode;
}) {
    return (
        <div
            role="group"
            aria-labelledby={id}
            className="flex shrink-0 flex-col items-center justify-center gap-0.5 border-r px-3 py-2 last:border-r-0 sm:px-4"
        >
            <div className="flex h-11 items-center">{children}</div>
            <span
                id={id}
                className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase"
            >
                {etiqueta}
            </span>
        </div>
    );
}

/** Bajar / valor / subir, con botones de 44 px de alto. */
function Paso({
    valor,
    texto,
    min,
    max,
    paso = 1,
    alCambiar,
    nombre,
    descripcion,
}: {
    valor: number;
    texto: string;
    min: number;
    max: number;
    paso?: number;
    alCambiar: (valor: number) => void;
    nombre: string;
    descripcion: string;
}) {
    const ajustar = (delta: number) =>
        alCambiar(
            Math.round(Math.min(max, Math.max(min, valor + delta)) * 100) / 100,
        );
    const boton =
        'flex h-11 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-30';
    return (
        <>
            <button
                type="button"
                className={boton}
                onClick={() => ajustar(-paso)}
                disabled={valor <= min}
                aria-label={`Bajar ${nombre}`}
            >
                <ChevronDown className="size-4" />
            </button>
            <output
                aria-live="polite"
                aria-label={descripcion}
                className="min-w-12 text-center text-sm font-semibold tabular-nums"
            >
                {texto}
            </output>
            <button
                type="button"
                className={boton}
                onClick={() => ajustar(paso)}
                disabled={valor >= max}
                aria-label={`Subir ${nombre}`}
            >
                <ChevronUp className="size-4" />
            </button>
        </>
    );
}

const METODOS: { valor: MetodoSuavizado; titulo: string }[] = [
    { valor: 'hmm', titulo: 'HMM + Viterbi (estable)' },
    { valor: 'mediana', titulo: 'Mediana (sigue cambios cortos)' },
];

/**
 * Barra de herramientas debajo del reproductor. En el móvil se desplaza en
 * horizontal.
 */
export function BarraHerramientas({
    volumen,
    alCambiarVolumen,
    velocidad,
    alCambiarVelocidad,
    capo,
    alCambiarCapo,
    semitonos,
    alCambiarSemitonos,
    preferencia,
    alCambiarPreferencia,
    metodo,
    alCambiarMetodo,
    className,
}: Props) {
    const IconoVolumen =
        volumen === 0 ? VolumeX : volumen < 0.5 ? Volume1 : Volume2;
    const signo = semitonos > 0 ? '+' : semitonos < 0 ? '−' : '';

    return (
        <div
            role="toolbar"
            aria-label="Herramientas"
            className={cn(
                'flex [scrollbar-width:none] overflow-x-auto [&::-webkit-scrollbar]:hidden',
                className,
            )}
        >
            <Herramienta etiqueta="Volumen" id="h-volumen">
                <button
                    type="button"
                    onClick={() => alCambiarVolumen(volumen === 0 ? 1 : 0)}
                    aria-label={volumen === 0 ? 'Activar sonido' : 'Silenciar'}
                    className="flex size-11 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                    <IconoVolumen className="size-5" />
                </button>
                <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={volumen}
                    onChange={(e) => alCambiarVolumen(Number(e.target.value))}
                    aria-label="Volumen"
                    aria-valuetext={`${Math.round(volumen * 100)} %`}
                    className="h-11 w-20 cursor-pointer accent-foreground sm:w-24"
                />
            </Herramienta>

            <Herramienta etiqueta="Tempo" id="h-tempo">
                <Paso
                    valor={velocidad}
                    texto={`${Math.round(velocidad * 100)}%`}
                    min={0.5}
                    max={1.5}
                    paso={0.05}
                    alCambiar={alCambiarVelocidad}
                    nombre="tempo"
                    descripcion={`Tempo al ${Math.round(velocidad * 100)} por ciento`}
                />
            </Herramienta>

            <Herramienta etiqueta="Capo" id="h-capo">
                <Paso
                    valor={capo}
                    texto={capo === 0 ? 'No' : String(capo)}
                    min={0}
                    max={11}
                    alCambiar={alCambiarCapo}
                    nombre="capo"
                    descripcion={
                        capo === 0 ? 'Sin capo' : `Capo en el traste ${capo}`
                    }
                />
            </Herramienta>

            <Herramienta etiqueta="Transponer" id="h-transponer">
                <Paso
                    valor={semitonos}
                    texto={`${signo}${Math.abs(semitonos)}`}
                    min={-11}
                    max={11}
                    alCambiar={alCambiarSemitonos}
                    nombre="un semitono"
                    descripcion={
                        semitonos === 0
                            ? 'Tono original'
                            : `${semitonos} semitonos`
                    }
                />
            </Herramienta>

            <Herramienta etiqueta="Más" id="h-mas">
                <DropdownMenu>
                    <DropdownMenuTrigger
                        aria-label="Más opciones"
                        className="flex size-11 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[state=open]:bg-accent"
                    >
                        <Ellipsis className="size-5" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-64">
                        <DropdownMenuLabel>Alteraciones</DropdownMenuLabel>
                        <DropdownMenuRadioGroup
                            value={preferencia}
                            onValueChange={(v) =>
                                alCambiarPreferencia(v as PreferenciaAlteracion)
                            }
                        >
                            <DropdownMenuRadioItem value="sostenidos">
                                Sostenidos (C♯, F♯)
                            </DropdownMenuRadioItem>
                            <DropdownMenuRadioItem value="bemoles">
                                Bemoles (D♭, G♭)
                            </DropdownMenuRadioItem>
                        </DropdownMenuRadioGroup>
                        <DropdownMenuSeparator />
                        <DropdownMenuLabel>Suavizado</DropdownMenuLabel>
                        <DropdownMenuRadioGroup
                            value={metodo}
                            onValueChange={(v) =>
                                alCambiarMetodo(v as MetodoSuavizado)
                            }
                        >
                            {METODOS.map((m) => (
                                <DropdownMenuRadioItem
                                    key={m.valor}
                                    value={m.valor}
                                >
                                    {m.titulo}
                                </DropdownMenuRadioItem>
                            ))}
                        </DropdownMenuRadioGroup>
                    </DropdownMenuContent>
                </DropdownMenu>
            </Herramienta>
        </div>
    );
}
