/**
 * Reduce la tasa de muestreo por un factor entero promediando bloques de
 * muestras (filtro paso bajo sencillo + diezmado).
 *
 * Para detectar acordes basta con lo que hay por debajo de ~5 kHz: pasar de
 * 44,1/48 kHz a ~22 kHz reduce a la mitad el número de ventanas y, con la
 * misma ventana de 4096 muestras, duplica la resolución en frecuencia.
 *
 * @returns La señal reducida y su nueva tasa. Si la tasa ya es menor que
 *          `2 · tasaObjetivo`, devuelve la señal original.
 */
export function reducirTasa(
    muestras: Float32Array,
    tasaMuestreo: number,
    tasaObjetivo: number,
): { muestras: Float32Array; tasaMuestreo: number } {
    const factor = Math.floor(tasaMuestreo / tasaObjetivo);
    if (tasaObjetivo <= 0 || factor < 2) return { muestras, tasaMuestreo };

    const largo = Math.floor(muestras.length / factor);
    const salida = new Float32Array(largo);
    for (let i = 0; i < largo; i++) {
        let suma = 0;
        const base = i * factor;
        for (let j = 0; j < factor; j++) suma += muestras[base + j];
        salida[i] = suma / factor;
    }
    return { muestras: salida, tasaMuestreo: tasaMuestreo / factor };
}
