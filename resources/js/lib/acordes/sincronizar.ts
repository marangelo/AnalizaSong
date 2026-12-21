import { normalizarL2 } from './plantillas';
import { SIN_ACORDE } from './tipos';
import type { Cromagrama, Plantilla, Segmento } from './tipos';

/**
 * Promedia el cromagrama dentro de cada pulso: un vector de 12 notas por
 * pulso (normalizado) y su energía media. Así se elige un acorde por pulso y
 * los cambios caen siempre sobre la rejilla del ritmo.
 */
export function cromagramaPorPulso(
    cromagrama: Cromagrama,
    pulsos: readonly number[],
    duracion: number,
): Cromagrama {
    const { cromas, energias, salto, tamVentana, tasaMuestreo } = cromagrama;
    const centro = (i: number) => (i * salto + tamVentana / 2) / tasaMuestreo;

    const cromasPulso: Float32Array[] = [];
    const energiasPulso = new Float32Array(pulsos.length);
    let v = 0;
    for (let p = 0; p < pulsos.length; p++) {
        const fin = p + 1 < pulsos.length ? pulsos[p + 1] : duracion;
        const suma = new Float32Array(12);
        let energia = 0;
        let cuenta = 0;
        // Las ventanas antes del primer pulso cuentan para el primero
        while (
            v < cromas.length &&
            (centro(v) < fin || p === pulsos.length - 1)
        ) {
            for (let n = 0; n < 12; n++) suma[n] += cromas[v][n] * energias[v];
            energia += energias[v];
            cuenta++;
            v++;
        }
        normalizarL2(suma);
        cromasPulso.push(suma);
        energiasPulso[p] = cuenta ? energia / cuenta : 0;
    }

    return {
        ...cromagrama,
        cromas: cromasPulso,
        energias: energiasPulso,
    };
}

/**
 * Permanencia del HMM para llegar a cada pulso: cambiar de acorde cuesta
 * menos al empezar el compás, algo más a su mitad y un poco más en los
 * otros pulsos. La preferencia es suave: un acorde que de verdad entra a
 * mitad de compás (D → G en el pulso 3) se detecta en su pulso.
 */
export function permanenciasPorCompas(
    totalPulsos: number,
    primerTiempoFuerte: number,
    pulsosPorCompas: number,
): Float32Array {
    const resultado = new Float32Array(totalPulsos);
    const mitad = Math.floor(pulsosPorCompas / 2);
    for (let i = 0; i < totalPulsos; i++) {
        const posicion =
            (((i - primerTiempoFuerte) % pulsosPorCompas) + pulsosPorCompas) %
            pulsosPorCompas;
        resultado[i] = posicion === 0 ? 0.5 : posicion === mitad ? 0.7 : 0.8;
    }
    return resultado;
}

/** Une pulsos consecutivos con el mismo acorde en segmentos. */
export function segmentosDePulsos(
    etiquetas: Int32Array,
    confianzas: Float32Array,
    plantillas: readonly Plantilla[],
    pulsos: readonly number[],
    duracion: number,
    sinAcorde = -1,
): Segmento[] {
    const segmentos: Segmento[] = [];
    let desde = 0;
    for (let i = 1; i <= etiquetas.length; i++) {
        if (i < etiquetas.length && etiquetas[i] === etiquetas[desde]) continue;
        let suma = 0;
        for (let j = desde; j < i; j++) suma += confianzas[j];
        const etiqueta = etiquetas[desde];
        segmentos.push({
            acorde:
                etiqueta === sinAcorde
                    ? SIN_ACORDE
                    : plantillas[etiqueta].nombre,
            // El primer segmento empieza en 0 aunque el primer pulso no
            inicio: desde === 0 ? 0 : pulsos[desde],
            fin: i < etiquetas.length ? pulsos[i] : duracion,
            confianza: suma / (i - desde),
        });
        desde = i;
    }
    return segmentos;
}
