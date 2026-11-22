/**
 * Decodificación de audio en el navegador. Es la única parte del analizador
 * que necesita `AudioContext`, por eso vive separada: el resto trabaja con
 * un `Float32Array` y puede correr en un Web Worker o en las pruebas.
 */

export interface AudioMono {
    muestras: Float32Array;
    tasaMuestreo: number;
    duracion: number;
}

/** Mezcla varios canales a mono promediándolos. */
export function mezclarAMono(canales: readonly Float32Array[]): Float32Array {
    if (canales.length === 0) return new Float32Array(0);
    if (canales.length === 1) return canales[0].slice();

    const largo = canales[0].length;
    const mono = new Float32Array(largo);
    for (const canal of canales) {
        for (let i = 0; i < largo; i++) mono[i] += canal[i];
    }
    for (let i = 0; i < largo; i++) mono[i] /= canales.length;
    return mono;
}

/** Decodifica un archivo MP3/WAV/OGG (lo que soporte el navegador) y lo mezcla a mono. */
export async function decodificarAudio(
    datos: ArrayBuffer | Blob,
): Promise<AudioMono> {
    const buffer = datos instanceof Blob ? await datos.arrayBuffer() : datos;
    const contexto = new AudioContext();
    try {
        const audio = await contexto.decodeAudioData(buffer);
        const canales = Array.from({ length: audio.numberOfChannels }, (_, i) =>
            audio.getChannelData(i),
        );
        return {
            muestras: mezclarAMono(canales),
            tasaMuestreo: audio.sampleRate,
            duracion: audio.duration,
        };
    } finally {
        void contexto.close();
    }
}
