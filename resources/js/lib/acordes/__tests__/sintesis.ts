/** Utilidades para generar audio sintético en las pruebas. */

export const TASA = 22050;

/** Frecuencia en Hz de una nota MIDI (A4 = 69 = 440 Hz). */
export function midiAHz(midi: number): number {
    return 440 * 2 ** ((midi - 69) / 12);
}

/** Notas MIDI por nombre (octava científica), p. ej. 'C4' = 60. */
export function midi(nota: string): number {
    const coincidencia = /^([A-G])(#|b)?(-?\d)$/.exec(nota);
    if (!coincidencia) throw new Error(`Nota inválida: ${nota}`);
    const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[
        coincidencia[1] as 'C'
    ];
    const alteracion =
        coincidencia[2] === '#' ? 1 : coincidencia[2] === 'b' ? -1 : 0;
    return 12 * (Number(coincidencia[3]) + 1) + base + alteracion;
}

/** Suma de senoidales con la misma amplitud (más un pequeño ataque/caída). */
export function acordeSintetico(
    notas: readonly string[],
    segundos: number,
    tasa = TASA,
    amplitud = 0.25,
): Float32Array {
    const largo = Math.round(segundos * tasa);
    const senal = new Float32Array(largo);
    const rampa = Math.min(largo / 2, Math.round(0.01 * tasa));
    for (const nota of notas) {
        const w = (2 * Math.PI * midiAHz(midi(nota))) / tasa;
        // Fase fija por nota: pruebas reproducibles
        const fase = (midi(nota) * 0.7) % (2 * Math.PI);
        for (let i = 0; i < largo; i++)
            senal[i] += amplitud * Math.sin(w * i + fase);
    }
    for (let i = 0; i < rampa; i++) {
        senal[i] *= i / rampa;
        senal[largo - 1 - i] *= i / rampa;
    }
    return senal;
}

export function silencio(segundos: number, tasa = TASA): Float32Array {
    return new Float32Array(Math.round(segundos * tasa));
}

export function concatenar(...partes: Float32Array[]): Float32Array {
    const total = partes.reduce((n, p) => n + p.length, 0);
    const salida = new Float32Array(total);
    let posicion = 0;
    for (const parte of partes) {
        salida.set(parte, posicion);
        posicion += parte.length;
    }
    return salida;
}

/** Ruido blanco reproducible (generador congruencial lineal). */
export function agregarRuido(
    senal: Float32Array,
    amplitud: number,
    semilla = 1,
): Float32Array {
    let estado = semilla;
    const salida = senal.slice();
    for (let i = 0; i < salida.length; i++) {
        estado = (estado * 1664525 + 1013904223) >>> 0;
        salida[i] += amplitud * (estado / 0xffffffff - 0.5) * 2;
    }
    return salida;
}

/** Fila de similitudes "one-hot" (con un poco de fondo) para probar el suavizado. */
export function filaUnoCaliente(
    columnas: number,
    indice: number,
    valor = 0.9,
    fondo = 0.4,
): Float32Array {
    const fila = new Float32Array(columnas).fill(fondo);
    if (indice >= 0) fila[indice] = valor;
    return fila;
}
