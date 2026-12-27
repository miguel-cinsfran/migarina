import { migaSeMuestra } from '$lib/miga/presencia';
import { saludar } from '$lib/miga/saludo.svelte';
import { AJUSTES } from '$lib/preferencias/ajustes';
import {
	cargarBuffer,
	detenerFuentes,
	estaCorriendo,
	fijar,
	rampa,
	rampaEn,
	suspender,
	type RegistroDeFuente
} from './audio-web';
import { CANCIONES, PASO, SOLAPE, proximaCancion, rutaDeTrozo, type Cancion } from './canciones';
import { rutasDeMiga } from './eventos';
import { suenaOtraApp as consultarOtraApp } from './otra-app';

interface Dependencias {
	crearContexto?: () => AudioContext | null;
	traer?: (ruta: string) => Promise<{ ok: boolean; arrayBuffer(): Promise<ArrayBuffer> }>;
	azar?: () => number;
	ahora?: () => number;
	alSaludar?: () => void;
	suenaOtraApp?: () => Promise<boolean>;
}

type MarcaSaludo = { saludado: boolean };

interface EstadoArranque {
	intento: number;
	cancion: Cancion;
	indice: number;
	ultimoInicio: number;
	ultimoFin: number;
	gananciaUltimo: GainNode | null;
	fallido: boolean;
	cola: Promise<void>;
	saludado: boolean;
}

const ESPERA_SALUDO = 0.05;
const ESPERA_TARDE = 0.05;
const SILENCIO_ENTRE_CANCIONES = 1;
const DURACION_PAUSA = 0.25;
const ESPERA_SUSPENSION_MS = 300;
const DURACION_APAGADO = 0.4;
const ESPERA_APAGADO_MS = 400;
const DURACION_VUELTA = 0.8;
const DURACION_VOLUMEN = 0.05;
const INACTIVIDAD_MS = 30 * 60 * 1000;
const PAUSA_CORTA_MS = 2000;

function contextoDelNavegador(): AudioContext | null {
	if (typeof AudioContext === 'undefined') return null;
	return new AudioContext({ latencyHint: 'playback' });
}

export function crearMusica({
	crearContexto = contextoDelNavegador,
	traer = fetch,
	azar = Math.random,
	ahora = Date.now,
	alSaludar = () => undefined,
	suenaOtraApp = consultarOtraApp
}: Dependencias = {}) {
	let contexto: AudioContext | null = null;
	let gananciaEncendido: GainNode | null = null;
	let gananciaVolumen: GainNode | null = null;
	let estado: EstadoArranque | null = null;
	let intentoActual = 0;
	let intentoConsulta = 0;
	let conCancion = false;
	let abierto = false;
	let pausada = false;
	let horaPausa = 0;
	let temporizadorSuspension: ReturnType<typeof setTimeout> | null = null;
	let temporizadorApagado: ReturnType<typeof setTimeout> | null = null;
	let quitarOyentesDeGesto: (() => void) | null = null;
	const fuentesActivas = new Set<RegistroDeFuente>();

	function asegurarContexto(): AudioContext | null {
		if (contexto) return contexto;
		try {
			contexto = crearContexto();
		} catch {
			return null;
		}
		if (!contexto) return null;
		try {
			const encendido = contexto.createGain();
			encendido.gain.value = 1;
			encendido.connect(contexto.destination);
			const volumen = contexto.createGain();
			volumen.gain.value = AJUSTES.musica.volumen.leer();
			volumen.connect(encendido);
			gananciaEncendido = encendido;
			gananciaVolumen = volumen;
		} catch {
			contexto = null;
			gananciaEncendido = null;
			gananciaVolumen = null;
			return null;
		}
		return contexto;
	}

	function cancelarSuspension() {
		if (temporizadorSuspension !== null) {
			clearTimeout(temporizadorSuspension);
			temporizadorSuspension = null;
		}
	}

	function cancelarApagado() {
		if (temporizadorApagado !== null) {
			clearTimeout(temporizadorApagado);
			temporizadorApagado = null;
		}
	}

	function cancelarTemporizadores() {
		cancelarSuspension();
		cancelarApagado();
	}

	function quitarOyentes() {
		if (!quitarOyentesDeGesto) return;
		const quitar = quitarOyentesDeGesto;
		quitarOyentesDeGesto = null;
		try {
			quitar();
		} catch {
			return;
		}
	}

	function esperarGesto(alGesto: () => void) {
		quitarOyentes();
		if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
		const oyente = () => {
			quitarOyentes();
			alGesto();
		};
		try {
			window.addEventListener('pointerup', oyente);
			window.addEventListener('keydown', oyente);
		} catch {
			return;
		}
		quitarOyentesDeGesto = () => {
			window.removeEventListener('pointerup', oyente);
			window.removeEventListener('keydown', oyente);
		};
	}

	function avisarSaludo(ctx: AudioContext, intento: number, arranque: MarcaSaludo | null) {
		if (intento !== intentoActual) return;
		if (!estaCorriendo(ctx)) return;
		quitarOyentes();
		if (arranque && !arranque.saludado) {
			arranque.saludado = true;
			try {
				alSaludar();
			} catch {
				return;
			}
		}
	}

	function reanudarContexto(
		ctx: AudioContext,
		intento: number,
		arranque: MarcaSaludo | null,
		haySaludo: boolean
	) {
		if (pausada) return;
		if (estaCorriendo(ctx)) {
			if (haySaludo) avisarSaludo(ctx, intento, arranque);
			return;
		}
		const intentar = () => {
			if (intento !== intentoActual || pausada) return;
			try {
				Promise.resolve(ctx.resume()).then(
					() => {
						if (haySaludo) avisarSaludo(ctx, intento, arranque);
						else if (intento === intentoActual && estaCorriendo(ctx)) quitarOyentes();
					},
					() => undefined
				);
			} catch {
				return;
			}
		};
		esperarGesto(intentar);
		intentar();
		if (estaCorriendo(ctx)) quitarOyentes();
	}

	function encolarTrozo(
		arranque: EstadoArranque,
		cancion: Cancion,
		indice: number,
		conSubida: boolean,
		inicioEsperado: () => number
	) {
		const intento = arranque.intento;
		const anterior = arranque.cola;
		const tarea = anterior.then(async () => {
			if (intento !== intentoActual) return;
			if (arranque.fallido) return;
			const ctx = contexto;
			if (!ctx || !gananciaVolumen) return;
			const buffer = await cargarBuffer(ctx, traer, rutaDeTrozo(cancion, indice));
			if (intento !== intentoActual) return;
			if (arranque.fallido) return;
			if (!buffer) {
				arranque.fallido = true;
				return;
			}
			programarTrozo(arranque, inicioEsperado(), buffer, conSubida);
		});
		arranque.cola = tarea.catch(() => undefined);
	}

	function programarTrozo(
		arranque: EstadoArranque,
		inicioPedido: number,
		buffer: AudioBuffer,
		conSubida: boolean
	) {
		const ctx = contexto;
		if (!ctx || !gananciaVolumen) return;
		let inicio = inicioPedido;
		if (inicio < ctx.currentTime) inicio = ctx.currentTime + ESPERA_TARDE;
		const ganancia = ctx.createGain();
		if (conSubida) {
			rampaEn(ganancia.gain, 0, 1, inicio, SOLAPE);
			if (arranque.gananciaUltimo) {
				rampaEn(arranque.gananciaUltimo.gain, 1, 0, inicio, SOLAPE);
			}
		} else {
			try {
				ganancia.gain.value = 1;
			} catch {
				// La ganancia queda en 1 de fábrica si el parámetro no acepta asignación.
			}
		}
		ganancia.connect(gananciaVolumen);
		const fuente = ctx.createBufferSource();
		fuente.buffer = buffer;
		fuente.connect(ganancia);
		const registro: RegistroDeFuente = { fuente, ganancia };
		fuentesActivas.add(registro);
		const intento = arranque.intento;
		fuente.onended = () => {
			fuentesActivas.delete(registro);
			try {
				fuente.buffer = null;
			} catch {
				return;
			}
			if (intento !== intentoActual) return;
			if (arranque.fallido) return;
			encolarSiguiente(arranque);
		};
		try {
			fuente.start(inicio);
		} catch {
			return;
		}
		arranque.ultimoInicio = inicio;
		arranque.ultimoFin = inicio + buffer.duration;
		arranque.gananciaUltimo = ganancia;
	}

	// Se llama una vez al arrancar y otra por cada trozo que termina: así hay
	// siempre uno sonando y uno listo, también al cambiar de canción.
	function encolarSiguiente(arranque: EstadoArranque) {
		if (arranque.indice + 1 < arranque.cancion.trozos) {
			arranque.indice += 1;
			encolarTrozo(
				arranque,
				arranque.cancion,
				arranque.indice,
				true,
				() => arranque.ultimoInicio + PASO
			);
			return;
		}
		const nombre = proximaCancion(azar);
		const siguiente = CANCIONES.find((elemento) => elemento.nombre === nombre);
		if (!siguiente) return;
		arranque.cancion = siguiente;
		arranque.indice = 0;
		encolarTrozo(
			arranque,
			siguiente,
			0,
			false,
			() => arranque.ultimoFin + SILENCIO_ENTRE_CANCIONES
		);
	}

	function preguntarOtraApp(): Promise<boolean> {
		try {
			return Promise.resolve(suenaOtraApp()).then(
				(suena) => suena === true,
				() => false
			);
		} catch {
			return Promise.resolve(false);
		}
	}

	function programarSaludo(ctx: AudioContext, saludo: AudioBuffer, nivel: number, cuando: number) {
		const gananciaSaludo = ctx.createGain();
		try {
			gananciaSaludo.gain.value = nivel;
		} catch {
			// La ganancia conserva su valor de fábrica si no acepta asignación.
		}
		if (gananciaEncendido) gananciaSaludo.connect(gananciaEncendido);
		const fuenteSaludo = ctx.createBufferSource();
		fuenteSaludo.buffer = saludo;
		fuenteSaludo.connect(gananciaSaludo);
		const registro: RegistroDeFuente = { fuente: fuenteSaludo, ganancia: gananciaSaludo };
		fuentesActivas.add(registro);
		fuenteSaludo.onended = () => {
			fuentesActivas.delete(registro);
			try {
				fuenteSaludo.buffer = null;
			} catch {
				// Un búfer que no se suelta no impide seguir.
			}
			if (!conCancion) suspender(ctx);
		};
		try {
			fuenteSaludo.start(cuando);
		} catch {
			// Sin fuente de saludo, la canción sigue sola.
		}
	}

	function iniciarConCancion(intento: number, volumen: number, carga: Promise<AudioBuffer | null>) {
		const nombre = proximaCancion(azar);
		const cancion = CANCIONES.find((elemento) => elemento.nombre === nombre);
		if (!cancion) return;
		const ctx = asegurarContexto();
		if (!ctx) return;
		if (gananciaEncendido) fijar(ctx, gananciaEncendido.gain, 1);
		const arranque: EstadoArranque = {
			intento,
			cancion,
			indice: 0,
			ultimoInicio: 0,
			ultimoFin: 0,
			gananciaUltimo: null,
			fallido: false,
			cola: Promise.resolve(),
			saludado: false
		};
		estado = arranque;
		conCancion = true;
		const cargaTrozo = cargarBuffer(ctx, traer, rutaDeTrozo(cancion, 0));
		void Promise.all([cargaTrozo, carga]).then(([trozo, saludo]) => {
			if (intento !== intentoActual) return;
			if (estado !== arranque) return;
			if (!trozo) {
				arranque.fallido = true;
				return;
			}
			const t = ctx.currentTime + ESPERA_SALUDO;
			const haySaludo = saludo !== null;
			const inicioCancion = haySaludo ? t + Math.max(0, saludo!.duration / 2 - 1) : t;
			if (saludo) programarSaludo(ctx, saludo, volumen, t);
			programarTrozo(arranque, inicioCancion, trozo, false);
			encolarSiguiente(arranque);
			reanudarContexto(ctx, intento, arranque, haySaludo);
		});
	}

	function arrancar(conSaludo: boolean) {
		intentoActual += 1;
		const intento = intentoActual;
		intentoConsulta += 1;
		const consulta = intentoConsulta;
		cancelarTemporizadores();
		quitarOyentes();
		detenerFuentes(fuentesActivas);
		pausada = false;
		abierto = true;
		estado = null;
		conCancion = false;
		const volumenMiga = AJUSTES.miga.volumen.leer();
		const correspondeSaludo =
			conSaludo && migaSeMuestra() && AJUSTES.miga.sonidos.leer() && volumenMiga > 0;
		const variantesDeSaludo = rutasDeMiga['miga-saludo'];
		const rutaSaludo = correspondeSaludo
			? variantesDeSaludo[
					Math.min(Math.floor(azar() * variantesDeSaludo.length), variantesDeSaludo.length - 1)
				]
			: null;
		if (!conSaludo) {
			iniciarConCancion(intento, volumenMiga, Promise.resolve(null));
			return;
		}
		const ctxSaludo = rutaSaludo ? asegurarContexto() : null;
		const cargaSaludo = ctxSaludo
			? cargarBuffer(ctxSaludo, traer, rutaSaludo!)
			: Promise.resolve(null);
		void preguntarOtraApp().then((otraApp) => {
			if (consulta !== intentoConsulta) return;
			if (otraApp) {
				if (!ctxSaludo) return;
				void cargaSaludo.then((saludo) => {
					if (consulta !== intentoConsulta || !saludo) return;
					const ctx = ctxSaludo;
					if (gananciaEncendido) fijar(ctx, gananciaEncendido.gain, 1);
					programarSaludo(ctx, saludo, volumenMiga, ctx.currentTime + ESPERA_SALUDO);
					reanudarContexto(ctx, intento, { saludado: false }, true);
				});
				return;
			}
			iniciarConCancion(intento, volumenMiga, cargaSaludo);
		});
	}

	function abrir() {
		if (!AJUSTES.musica.activada.leer()) return;
		arrancar(true);
	}

	// La hora es la de la primera pausa: si otra app dejó la música callada, salir
	// otra vez no la cuenta como recién pausada.
	function marcarPausa() {
		if (!pausada) horaPausa = ahora();
		pausada = true;
	}

	function pausar() {
		intentoConsulta += 1;
		if (!contexto || !gananciaEncendido) {
			if (abierto) marcarPausa();
			return;
		}
		marcarPausa();
		rampa(contexto, gananciaEncendido.gain, 0, DURACION_PAUSA);
		cancelarSuspension();
		temporizadorSuspension = setTimeout(() => {
			temporizadorSuspension = null;
			if (!pausada) return;
			if (contexto) suspender(contexto);
		}, ESPERA_SUSPENSION_MS);
	}

	function reanudar() {
		cancelarSuspension();
		pausada = false;
		const ctx = contexto;
		if (!conCancion || !ctx) {
			arrancar(false);
			return;
		}
		if (gananciaEncendido) rampa(ctx, gananciaEncendido.gain, 1, DURACION_VUELTA);
		reanudarContexto(ctx, intentoActual, estado, false);
	}

	function volver() {
		intentoConsulta += 1;
		if (!abierto) {
			abrir();
			return;
		}
		if (!pausada) return;
		if (!AJUSTES.musica.activada.leer()) return;
		if (ahora() - horaPausa >= INACTIVIDAD_MS) {
			pausada = false;
			detenerFuentes(fuentesActivas);
			quitarOyentes();
			abrir();
			return;
		}
		const consulta = intentoConsulta;
		if (conCancion && ahora() - horaPausa < PAUSA_CORTA_MS) {
			reanudar();
			return;
		}
		void preguntarOtraApp().then((otraApp) => {
			if (consulta !== intentoConsulta) return;
			if (otraApp) return;
			reanudar();
		});
	}

	function activar(valor: boolean) {
		AJUSTES.musica.activada.guardar(valor);
		intentoConsulta += 1;
		if (!valor) {
			intentoActual += 1;
			quitarOyentes();
			cancelarSuspension();
			cancelarApagado();
			pausada = false;
			if (contexto && gananciaEncendido) {
				rampa(contexto, gananciaEncendido.gain, 0, DURACION_APAGADO);
				temporizadorApagado = setTimeout(() => {
					temporizadorApagado = null;
					detenerFuentes(fuentesActivas);
					if (contexto) suspender(contexto);
				}, ESPERA_APAGADO_MS);
			} else {
				detenerFuentes(fuentesActivas);
			}
			return;
		}
		cancelarTemporizadores();
		quitarOyentes();
		arrancar(false);
	}

	function cambiarVolumen(valor: number) {
		AJUSTES.musica.volumen.guardar(valor);
		if (contexto && gananciaVolumen) {
			rampa(contexto, gananciaVolumen.gain, valor, DURACION_VOLUMEN);
		}
	}

	return {
		abrir,
		pausar,
		volver,
		activar,
		cambiarVolumen
	};
}

export const musica = crearMusica({ alSaludar: saludar });
