import { Minus, Plus, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { PreferenciaAlteracion } from '@/lib/acordes';

interface Props {
    semitonos: number;
    alCambiar: (semitonos: number) => void;
    preferencia: PreferenciaAlteracion;
    alCambiarPreferencia: (preferencia: PreferenciaAlteracion) => void;
}

const LIMITE = 11;

/** Transponer ±semitonos (Tonal.js) y elegir sostenidos o bemoles. */
export function SelectorTransposicion({
    semitonos,
    alCambiar,
    preferencia,
    alCambiarPreferencia,
}: Props) {
    const texto =
        semitonos === 0
            ? 'Original'
            : `${semitonos > 0 ? '+' : '−'}${Math.abs(semitonos)}`;

    return (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <div
                className="flex items-center gap-1"
                role="group"
                aria-label="Transponer"
            >
                <Button
                    variant="outline"
                    size="icon"
                    className="size-11 rounded-full"
                    onClick={() => alCambiar(Math.max(-LIMITE, semitonos - 1))}
                    disabled={semitonos <= -LIMITE}
                    aria-label="Bajar un semitono"
                >
                    <Minus />
                </Button>
                <output
                    aria-live="polite"
                    className="w-24 text-center tabular-nums"
                    aria-label={`Transposición: ${semitonos === 0 ? 'tono original' : `${semitonos} semitonos`}`}
                >
                    <span className="block text-lg leading-tight font-semibold">
                        {texto}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                        semitonos
                    </span>
                </output>
                <Button
                    variant="outline"
                    size="icon"
                    className="size-11 rounded-full"
                    onClick={() => alCambiar(Math.min(LIMITE, semitonos + 1))}
                    disabled={semitonos >= LIMITE}
                    aria-label="Subir un semitono"
                >
                    <Plus />
                </Button>
                {semitonos !== 0 && (
                    <Button
                        variant="ghost"
                        className="h-11"
                        onClick={() => alCambiar(0)}
                    >
                        <RotateCcw /> Original
                    </Button>
                )}
            </div>

            <ToggleGroup
                type="single"
                variant="outline"
                value={preferencia}
                onValueChange={(v) =>
                    v && alCambiarPreferencia(v as PreferenciaAlteracion)
                }
                aria-label="Alteraciones"
            >
                <ToggleGroupItem
                    value="sostenidos"
                    className="h-11 px-4"
                    aria-label="Sostenidos"
                >
                    ♯
                </ToggleGroupItem>
                <ToggleGroupItem
                    value="bemoles"
                    className="h-11 px-4"
                    aria-label="Bemoles"
                >
                    ♭
                </ToggleGroupItem>
            </ToggleGroup>
        </div>
    );
}
