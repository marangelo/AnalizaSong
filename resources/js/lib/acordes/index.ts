/**
 * Detector de acordes por procesamiento de señales (DSP), sin IA.
 * TypeScript puro: no depende de React.
 */
export * from './tipos';
export { analizarMuestras, OPCIONES_POR_DEFECTO } from './analizador';
export { decodificarAudio, mezclarAMono } from './audio';
export type { AudioMono } from './audio';
export { calcularCromagrama } from './cromagrama';
export {
    calcularSimilitudes,
    clasificarVentanas,
    similitudCoseno,
} from './clasificador';
export {
    generarPlantillas,
    nombreAcorde,
    NOMBRES_NOTAS,
    TIPOS_ACORDE,
    TIPOS_FASE_1,
} from './plantillas';
export {
    acordesPorPulso,
    ajustarRejilla,
    analizarRitmo,
    calcularEnvolventeAtaques,
    elegirTiempoFuerte,
    estimarPeriodo,
    pulsosDeRejilla,
} from './ritmo';
export {
    cromagramaPorPulso,
    permanenciasPorCompas,
    segmentosDePulsos,
} from './sincronizar';
export { eliminarSegmentosCortos, unirSegmentos } from './segmentos';
export { filtroMediana, viterbi } from './suavizado';
export { acordeConCapo, posicionGuitarra, trasteInicial } from './guitarra';
export type { PosicionGuitarra } from './guitarra';
export { transponerAcorde, transponerSegmentos } from './transponer';
export type { PreferenciaAlteracion } from './transponer';
export {
    AnalisisCancelado,
    analizarArchivo,
    analizarEnWorker,
} from './cliente';
export type { EtapaAnalisis, OpcionesCliente } from './cliente';
export type { MensajeAnalizar, MensajeWorker } from './mensajes';
