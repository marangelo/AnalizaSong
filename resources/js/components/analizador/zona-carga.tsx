import { FileAudio, Upload } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import type { DragEvent } from 'react';
import { cn } from '@/lib/utils';

const TIPOS_ACEPTADOS = 'audio/*,.mp3,.wav,.ogg,.oga,.m4a,.flac';

interface Props {
    alSeleccionar: (archivo: File) => void;
    className?: string;
}

/**
 * Zona para soltar un archivo de audio. Arrastrar es opcional: toda la zona
 * es un botón que abre el selector de archivos (clic, toque o teclado).
 */
export function ZonaCarga({ alSeleccionar, className }: Props) {
    const entrada = useRef<HTMLInputElement>(null);
    const [encima, setEncima] = useState(false);
    const [aviso, setAviso] = useState<string | null>(null);
    const idAyuda = useId();

    const recibir = (archivos: FileList | null) => {
        const archivo = archivos?.[0];
        if (!archivo) return;
        if (archivo.type && !archivo.type.startsWith('audio/')) {
            setAviso(`"${archivo.name}" no parece un archivo de audio.`);
            return;
        }
        setAviso(null);
        alSeleccionar(archivo);
    };

    const alSoltar = (e: DragEvent) => {
        e.preventDefault();
        setEncima(false);
        recibir(e.dataTransfer.files);
    };

    return (
        <div className={className}>
            <button
                type="button"
                onClick={() => entrada.current?.click()}
                onDragEnter={(e) => {
                    e.preventDefault();
                    setEncima(true);
                }}
                onDragOver={(e) => e.preventDefault()}
                onDragLeave={() => setEncima(false)}
                onDrop={alSoltar}
                aria-describedby={idAyuda}
                className={cn(
                    'group flex w-full cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors duration-150 sm:py-16',
                    'outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50',
                    'active:scale-[0.99] motion-reduce:active:scale-100',
                    encima
                        ? 'border-foreground/60 bg-accent'
                        : 'border-border hover:border-foreground/30 hover:bg-accent/50',
                )}
            >
                <span
                    aria-hidden
                    className={cn(
                        'flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform duration-200',
                        encima && 'scale-110 motion-reduce:scale-100',
                    )}
                >
                    {encima ? (
                        <FileAudio className="size-6" />
                    ) : (
                        <Upload className="size-6" />
                    )}
                </span>
                <span className="space-y-1">
                    <span className="block text-base font-semibold">
                        {encima
                            ? 'Suelta el archivo aquí'
                            : 'Elige una canción'}
                    </span>
                    <span
                        id={idAyuda}
                        className="block text-sm text-muted-foreground"
                    >
                        o arrástrala aquí · MP3, WAV u OGG
                    </span>
                </span>
            </button>
            <input
                ref={entrada}
                type="file"
                accept={TIPOS_ACEPTADOS}
                className="sr-only"
                tabIndex={-1}
                aria-hidden
                onChange={(e) => {
                    recibir(e.target.files);
                    e.target.value = '';
                }}
            />
            {aviso && (
                <p role="alert" className="mt-3 text-sm text-destructive">
                    {aviso}
                </p>
            )}
        </div>
    );
}
