import { migaSeMuestra } from '$lib/miga/presencia';
import { saludar } from '$lib/miga/saludo.svelte';
import { AJUSTES } from '$lib/preferencias/ajustes';
import { CANCIONES, PASO, SOLAPE, proximaCancion, rutaDeTrozo, type Cancion } from './canciones';
import { rutasDeMiga } from './eventos';

interface Dependencias {
	crearContexto?: () => AudioContext | null;
	traer?: (ruta: string) => Promise<{ ok: boolean; arrayBuffer(): Promise<ArrayBuffer> }>;
	azar?: () => number;
	ahora?: () => number;
	alSaludar?: () => void;
}

interface RegistroDeFuente {
	fuente: AudioBufferSourceNode;
	ganancia: GainNode;
}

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

function contextoDelNavegador(): AudioContext | null {
	if (typeof AudioContext === 'undefined') return null;
	return new AudioContext({ latencyHint: 'playback' });
}

export function crearMusica({
	crearContexto = contextoDelNavegador,
	traer = fetch,
	azar = Math.random,
	ahora = Date.now,
	alSaludar = () => undefined
}: Dependencias = {}) {
	let contexto: AudioContext | null = null;
	let gananciaEncendido: GainNode | null = null;
	let gananciaVolumen: GainNode | null = null;
	let estado: EstadoArranque | null = null;
	let intentoActual = 0;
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

	function rampa(param: AudioParam, objetivo: number, duracion: number) {
		if (!contexto) return;
		const cuando = contexto.currentTime;
		try {
			param.cancelScheduledValues(cuando);
			param.setValueAtTime(param.value, cuando);
			param.linearRampToValueAtTime(objetivo, cuando + duracion);
		} catch {
			return;
		}
	}

	function fijar(param: AudioParam, valor: number) {
		if (!contexto) return;
		const cuando = contexto.currentTime;
		try {
			param.cancelScheduledValues(cuando);
			param.setValueAtTime(valor, cuando);
		} catch {
			return;
		}
	}

	function rampaEn(
		param: AudioParam,
		desde: number,
		hasta: number,
		cuando: number,
		duracion: number
	) {
		try {
			param.cancelScheduledValues(cuando);
			param.setValueAtTime(desde, cuando);
			param.linearRampToValueAtTime(hasta, cuando + duracion);
		} catch {
			return;
		}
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

	function estaCorriendo(ctx: AudioContext): boolean {
		return ctx.state === 'running';
	}

	function avisarSaludo(ctx: AudioContext, intento: number, arranque: EstadoArranque | null) {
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
		arranque: EstadoArranque | null,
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

	async function cargarBuffer(ctx: AudioContext, ruta: string): Promise<AudioBuffer | null> {
		try {
			const respuesta = await traer(ruta);
			if (!respuesta.ok) return null;
			const datos = await respuesta.arrayBuffer();
			return await ctx.decodeAudioData(datos);
		} catch {
			return null;
		}
	}

	function detenerFuentes() {
		for (const registro of [...fuentesActivas]) {
			fuentesActivas.delete(registro);
			try {
				registro.fuente.onended = null;
			} catch {
				continue;
			}
			try {
				registro.fuente.stop();
			} catch {
				continue;
			}
			try {
				registro.fuente.buffer = null;
			} catch {
				continue;
			}
		}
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
			const buffer = await cargarBuffer(ctx, rutaDeTrozo(cancion, indice));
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

	function arrancar(conSaludo: boolean) {
		intentoActual += 1;
		const intento = intentoActual;
		cancelarTemporizadores();
		quitarOyentes();
		detenerFuentes();
		pausada = false;
		abierto = true;
		const ctx = asegurarContexto();
		if (!ctx) return;
		if (gananciaEncendido) fijar(gananciaEncendido.gain, 1);
		const nombre = proximaCancion(azar);
		const cancion = CANCIONES.find((elemento) => elemento.nombre === nombre);
		if (!cancion) return;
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
		const volumenMiga = AJUSTES.miga.volumen.leer();
		const correspondeSaludo =
			conSaludo && migaSeMuestra() && AJUSTES.miga.sonidos.leer() && volumenMiga > 0;
		const variantesDeSaludo = rutasDeMiga['miga-saludo'];
		const rutaSaludo = correspondeSaludo
			? variantesDeSaludo[
					Math.min(Math.floor(azar() * variantesDeSaludo.length), variantesDeSaludo.length - 1)
				]
			: null;
		const cargaTrozo = cargarBuffer(ctx, rutaDeTrozo(cancion, 0));
		const cargaSaludo = rutaSaludo ? cargarBuffer(ctx, rutaSaludo) : Promise.resolve(null);
		void Promise.all([cargaTrozo, cargaSaludo]).then(([trozo, saludo]) => {
			if (intento !== intentoActual) return;
			if (estado !== arranque) return;
			if (!trozo) {
				arranque.fallido = true;
				return;
			}
			const t = ctx.currentTime + ESPERA_SALUDO;
			const haySaludo = saludo !== null;
			const inicioCancion = haySaludo ? t + Math.max(0, saludo!.duration / 2 - 1) : t;
			if (haySaludo) {
				const gananciaSaludo = ctx.createGain();
				try {
					gananciaSaludo.gain.value = volumenMiga;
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
						return;
					}
				};
				try {
					fuenteSaludo.start(t);
				} catch {
					// Sin fuente de saludo, la canción sigue sola.
				}
			}
			programarTrozo(arranque, inicioCancion, trozo, false);
			encolarSiguiente(arranque);
			reanudarContexto(ctx, intento, arranque, haySaludo);
		});
	}

	function suspender(ctx: AudioContext) {
		try {
			void Promise.resolve(ctx.suspend()).catch(() => undefined);
		} catch {
			return;
		}
	}

	function abrir() {
		if (!AJUSTES.musica.activada.leer()) return;
		arrancar(true);
	}

	function pausar() {
		if (!contexto || !gananciaEncendido) return;
		pausada = true;
		horaPausa = ahora();
		rampa(gananciaEncendido.gain, 0, DURACION_PAUSA);
		cancelarSuspension();
		temporizadorSuspension = setTimeout(() => {
			temporizadorSuspension = null;
			if (!pausada) return;
			if (contexto) suspender(contexto);
		}, ESPERA_SUSPENSION_MS);
	}

	function volver() {
		if (!abierto) {
			abrir();
			return;
		}
		if (!pausada) return;
		if (!AJUSTES.musica.activada.leer()) return;
		cancelarSuspension();
		if (ahora() - horaPausa >= INACTIVIDAD_MS) {
			pausada = false;
			detenerFuentes();
			quitarOyentes();
			abrir();
			return;
		}
		pausada = false;
		const ctx = contexto;
		if (!ctx) {
			abrir();
			return;
		}
		if (gananciaEncendido) rampa(gananciaEncendido.gain, 1, DURACION_VUELTA);
		reanudarContexto(ctx, intentoActual, estado, false);
	}

	function activar(valor: boolean) {
		AJUSTES.musica.activada.guardar(valor);
		if (!valor) {
			intentoActual += 1;
			quitarOyentes();
			cancelarSuspension();
			cancelarApagado();
			pausada = false;
			if (contexto && gananciaEncendido) {
				rampa(gananciaEncendido.gain, 0, DURACION_APAGADO);
				temporizadorApagado = setTimeout(() => {
					temporizadorApagado = null;
					detenerFuentes();
					if (contexto) suspender(contexto);
				}, ESPERA_APAGADO_MS);
			} else {
				detenerFuentes();
			}
			return;
		}
		cancelarTemporizadores();
		quitarOyentes();
		arrancar(false);
	}

	function cambiarVolumen(valor: number) {
		AJUSTES.musica.volumen.guardar(valor);
		if (contexto && gananciaVolumen) rampa(gananciaVolumen.gain, valor, DURACION_VOLUMEN);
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
