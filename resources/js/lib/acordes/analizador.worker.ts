/// <reference lib="webworker" />
/**
 * Web Worker del analizador: corre el DSP fuera del hilo principal para que
 * la interfaz no se congele.
 */
import { procesarMensaje } from './mensajes';
import type { MensajeAnalizar, MensajeWorker } from './mensajes';

const contexto = self as unknown as DedicatedWorkerGlobalScope;

contexto.addEventListener(
    'message',
    (evento: MessageEvent<MensajeAnalizar>) => {
        procesarMensaje(evento.data, (respuesta: MensajeWorker) =>
            contexto.postMessage(respuesta),
        );
    },
);
