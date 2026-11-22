import { Monitor, Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAppearance } from '@/hooks/use-appearance';
import type { Appearance } from '@/hooks/use-appearance';

const OPCIONES: { valor: Appearance; titulo: string; Icono: typeof Sun }[] = [
    { valor: 'light', titulo: 'Claro', Icono: Sun },
    { valor: 'dark', titulo: 'Oscuro', Icono: Moon },
    { valor: 'system', titulo: 'Sistema', Icono: Monitor },
];

/** Selector compacto de tema claro / oscuro / sistema. */
export function SelectorTema() {
    const { appearance, resolvedAppearance, updateAppearance } =
        useAppearance();
    const Icono = resolvedAppearance === 'dark' ? Moon : Sun;

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    variant="ghost"
                    size="icon"
                    className="size-11 rounded-full"
                    aria-label="Cambiar tema"
                >
                    <Icono className="size-5" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <DropdownMenuRadioGroup
                    value={appearance}
                    onValueChange={(v) => updateAppearance(v as Appearance)}
                >
                    {OPCIONES.map(({ valor, titulo, Icono: IconoOpcion }) => (
                        <DropdownMenuRadioItem
                            key={valor}
                            value={valor}
                            className="min-h-10"
                        >
                            <IconoOpcion aria-hidden className="size-4" />
                            {titulo}
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
