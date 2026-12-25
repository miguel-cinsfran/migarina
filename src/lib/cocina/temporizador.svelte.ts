import { anunciarAssertive, anunciarPolite } from '$lib/a11y/live-region';
import { M } from '$lib/mensajes/ui';
import { guardarTexto, leerTexto } from '$lib/preferencias/guardadas';
import { sonido } from '$lib/sonido/sonido';
import { cancelarAviso, programarAviso } from './aviso';

const CLAVE = 'cocina-temporizador';
const TOLERANCIA_MS = 30000;

export type EstadoTemporizador = 'inactivo' | 'corriendo' | 'terminado' | 'detenido';

export interface DatosTemporizador {
	recetaId: string;
	receta: string;
	texto: string;
	fin: number;
}

export const temporizador = $state({
	estado: 'inactivo' as EstadoTemporizador,
	recetaId: '',
	receta: '',
	texto: '',
	fin: 0,
	resta: 0
});

let recetaActual = '';
let intervalo: ReturnType<typeof setInterval> | null = null;
let repeticiones: ReturnType<typeof setTimeout>[] = [];

export function fijarRecetaActual(id: string): void {
	recetaActual = id;
}

export function textoDelTemporizador(): string {
	return recetaActual === temporizador.recetaId
		? temporizador.texto
		: M.cocina.avisoTemporizador(temporizador.texto, temporizador.receta);
}

function guardar(): void {
	guardarTexto(
		CLAVE,
		JSON.stringify({
			recetaId: temporizador.recetaId,
			receta: temporizador.receta,
			texto: temporizador.texto,
			fin: temporizador.fin
		})
	);
}

function leerGuardado(): DatosTemporizador | null {
	let crudo: unknown;
	try {
		crudo = JSON.parse(leerTexto(CLAVE) ?? 'null');
	} catch {
		return null;
	}
	if (
		crudo === null ||
		typeof crudo !== 'object' ||
		typeof (crudo as DatosTemporizador).recetaId !== 'string' ||
		typeof (crudo as DatosTemporizador).receta !== 'string' ||
		typeof (crudo as DatosTemporizador).texto !== 'string' ||
		typeof (crudo as DatosTemporizador).fin !== 'number' ||
		!Number.isFinite((crudo as DatosTemporizador).fin)
	)
		return null;
	return crudo as DatosTemporizador;
}

function quitarIntervalo(): void {
	if (intervalo !== null) clearInterval(intervalo);
	intervalo = null;
	for (const repeticion of repeticiones) clearTimeout(repeticion);
	repeticiones = [];
}

export function limpiarTemporizador(): void {
	quitarIntervalo();
	temporizador.estado = 'inactivo';
	temporizador.recetaId = '';
	temporizador.receta = '';
	temporizador.texto = '';
	temporizador.fin = 0;
	temporizador.resta = 0;
	guardarTexto(CLAVE, '');
}

function terminarSilencioso(): void {
	quitarIntervalo();
	temporizador.estado = 'terminado';
	temporizador.resta = 0;
	guardarTexto(CLAVE, '');
	anunciarPolite(M.cocina.temporizadorTerminado(textoDelTemporizador()));
	void cancelarAviso();
}

function terminarTemporizador(): void {
	quitarIntervalo();
	temporizador.estado = 'terminado';
	temporizador.resta = 0;
	guardarTexto(CLAVE, '');
	anunciarAssertive(M.cocina.temporizadorTerminado(textoDelTemporizador()));
	sonido.reproducir('temporizador');
	repeticiones = [
		setTimeout(() => sonido.reproducir('temporizador'), 2000),
		setTimeout(() => sonido.reproducir('temporizador'), 4000)
	];
	void cancelarAviso();
}

function comprobarFin(): void {
	if (temporizador.estado !== 'corriendo' || temporizador.fin === 0) return;
	const ahora = Date.now();
	const diferencia = temporizador.fin - ahora;
	if (diferencia > 0) {
		temporizador.resta = diferencia;
		return;
	}
	if (ahora - temporizador.fin > TOLERANCIA_MS) terminarSilencioso();
	else terminarTemporizador();
}

function iniciarIntervalo(): void {
	if (intervalo === null) intervalo = setInterval(comprobarFin, 1000);
}

export function iniciarTemporizador(
	datos: { recetaId: string; receta: string },
	duracion: { ms: number; texto: string }
): void {
	limpiarTemporizador();
	temporizador.recetaId = datos.recetaId;
	temporizador.receta = datos.receta;
	temporizador.texto = duracion.texto;
	const fin = Date.now() + duracion.ms;
	temporizador.fin = fin;
	temporizador.resta = duracion.ms;
	temporizador.estado = 'corriendo';
	guardar();
	iniciarIntervalo();
	sonido.reproducir('cuenta');
	anunciarPolite(M.cocina.temporizadorEnMarcha(textoDelTemporizador()));
	void programarAviso(
		temporizador,
		() => temporizador.estado === 'corriendo' && temporizador.fin === fin
	);
}

export function detenerTemporizador(): void {
	limpiarTemporizador();
	temporizador.estado = 'detenido';
	sonido.reproducir('cancelar');
	anunciarPolite(M.cocina.temporizadorDetenido);
	void cancelarAviso();
}

export function recuperar(ahora = Date.now()): void {
	const datos = leerGuardado();
	if (!datos) return;
	limpiarTemporizador();
	temporizador.recetaId = datos.recetaId;
	temporizador.receta = datos.receta;
	temporizador.texto = datos.texto;
	temporizador.fin = datos.fin;
	guardar();
	const diferencia = datos.fin - ahora;
	if (diferencia > 0) {
		temporizador.estado = 'corriendo';
		temporizador.resta = diferencia;
		iniciarIntervalo();
	} else if (ahora - datos.fin > TOLERANCIA_MS) {
		terminarSilencioso();
	} else {
		terminarTemporizador();
	}
}

function alCambiarVisibilidad(): void {
	if (document.visibilityState === 'visible') comprobarFin();
}

recuperar();
if (typeof document !== 'undefined') {
	document.addEventListener('visibilitychange', alCambiarVisibilidad);
}
