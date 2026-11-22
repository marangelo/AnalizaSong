import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';

export interface UseReproductor {
    audioRef: RefObject<HTMLAudioElement | null>;
    tiempo: number;
    duracion: number;
    reproduciendo: boolean;
    alternar: () => void;
    saltarA: (segundos: number) => void;
    adelantar: (segundos: number) => void;
}

/**
 * Controla un <audio> y expone el tiempo actual sincronizado con la pantalla
 * (requestAnimationFrame mientras suena: `timeupdate` solo llega ~4 veces/s
 * y el indicador se vería a saltos).
 */
export function useReproductor(url: string | null): UseReproductor {
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const [tiempo, setTiempo] = useState(0);
    const [duracion, setDuracion] = useState(0);
    const [reproduciendo, setReproduciendo] = useState(false);

    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        let cuadro = 0;
        const sincronizar = () => {
            setTiempo(audio.currentTime);
            if (!audio.paused) cuadro = requestAnimationFrame(sincronizar);
        };
        const alReproducir = () => {
            setReproduciendo(true);
            cancelAnimationFrame(cuadro);
            cuadro = requestAnimationFrame(sincronizar);
        };
        const alPausar = () => {
            setReproduciendo(false);
            cancelAnimationFrame(cuadro);
            setTiempo(audio.currentTime);
        };
        const alMetadatos = () => setDuracion(audio.duration || 0);
        const alSaltar = () => setTiempo(audio.currentTime);

        audio.addEventListener('play', alReproducir);
        audio.addEventListener('pause', alPausar);
        audio.addEventListener('ended', alPausar);
        audio.addEventListener('loadedmetadata', alMetadatos);
        audio.addEventListener('seeked', alSaltar);
        audio.addEventListener('timeupdate', alSaltar);

        setTiempo(0);
        setReproduciendo(false);
        return () => {
            cancelAnimationFrame(cuadro);
            audio.removeEventListener('play', alReproducir);
            audio.removeEventListener('pause', alPausar);
            audio.removeEventListener('ended', alPausar);
            audio.removeEventListener('loadedmetadata', alMetadatos);
            audio.removeEventListener('seeked', alSaltar);
            audio.removeEventListener('timeupdate', alSaltar);
        };
    }, [url]);

    const alternar = useCallback(() => {
        const audio = audioRef.current;
        if (!audio) return;
        if (audio.paused) void audio.play();
        else audio.pause();
    }, []);

    const saltarA = useCallback((segundos: number) => {
        const audio = audioRef.current;
        if (!audio) return;
        const limite = Number.isFinite(audio.duration)
            ? audio.duration
            : segundos;
        audio.currentTime = Math.min(Math.max(0, segundos), limite);
        // Respuesta inmediata en pantalla, sin esperar al evento 'seeked'
        setTiempo(audio.currentTime);
    }, []);

    const adelantar = useCallback(
        (segundos: number) =>
            saltarA((audioRef.current?.currentTime ?? 0) + segundos),
        [saltarA],
    );

    return {
        audioRef,
        tiempo,
        duracion,
        reproduciendo,
        alternar,
        saltarA,
        adelantar,
    };
}
