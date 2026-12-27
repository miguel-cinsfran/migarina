export interface Reproductor {
	cargar(ruta: string): { reproducir(volumen: number, velocidad?: number): Promise<void> } | null;
}

interface Dependencias {
	crearContexto?: () => AudioContext | null;
	traer?: (ruta: string) => Promise<{ ok: boolean; arrayBuffer(): Promise<ArrayBuffer> }>;
}

const ESPERA_REANUDAR = 300;
const INACTIVIDAD = 10_000;

function contextoDelNavegador(): AudioContext | null {
	if (typeof AudioContext === 'undefined') return null;
	// Una etiqueta de audio pide el foco de audio y baja la música y al lector de pantalla.
	return new AudioContext({ latencyHint: 'interactive' });
}

export function crearReproductorDeAudio({
	crearContexto = contextoDelNavegador,
	traer = fetch
}: Dependencias = {}): Reproductor {
	let contexto: AudioContext | null = null;
	let suspendiendo = false;
	let sonando = 0;
	let inactividad: ReturnType<typeof setTimeout> | null = null;

	function cancelarInactividad() {
		if (inactividad !== null) {
			clearTimeout(inactividad);
			inactividad = null;
		}
	}

	function suspender() {
		if (!contexto) return;
		suspendiendo = true;
		try {
			void Promise.resolve(contexto.suspend())
				.catch(() => undefined)
				.finally(() => {
					suspendiendo = false;
				});
		} catch {
			suspendiendo = false;
		}
	}

	function programarInactividad() {
		cancelarInactividad();
		inactividad = setTimeout(() => {
			inactividad = null;
			if (sonando === 0) suspender();
		}, INACTIVIDAD);
	}

	function estaOculta(): boolean {
		return typeof document !== 'undefined' && document.visibilityState === 'hidden';
	}

	function alCambiarVisibilidad() {
		if (!estaOculta() || sonando > 0) return;
		cancelarInactividad();
		suspender();
	}

	function estaCorriendo(ctx: AudioContext): boolean {
		return !suspendiendo && ctx.state === 'running';
	}

	async function asegurarCorriendo(ctx: AudioContext): Promise<boolean> {
		if (estaCorriendo(ctx)) return true;
		let espera: ReturnType<typeof setTimeout> | null = null;
		let reanudado: boolean;
		try {
			reanudado = await Promise.race([
				Promise.resolve(ctx.resume()).then(
					() => true,
					() => false
				),
				new Promise<boolean>((resolver) => {
					espera = setTimeout(() => resolver(false), ESPERA_REANUDAR);
				})
			]);
		} catch {
			return false;
		} finally {
			if (espera !== null) clearTimeout(espera);
		}
		if (!reanudado) return false;
		suspendiendo = false;
		return estaCorriendo(ctx);
	}

	async function descargarYDecodificar(
		ctx: AudioContext,
		ruta: string
	): Promise<AudioBuffer | null> {
		try {
			const respuesta = await traer(ruta);
			if (!respuesta.ok) return null;
			const datos = await respuesta.arrayBuffer();
			return await ctx.decodeAudioData(datos);
		} catch {
			return null;
		}
	}

	return {
		cargar(ruta) {
			if (!contexto) {
				try {
					contexto = crearContexto();
				} catch {
					return null;
				}
				if (contexto) {
					programarInactividad();
					if (typeof document !== 'undefined') {
						document.addEventListener('visibilitychange', alCambiarVisibilidad);
					}
				}
			}
			const ctx = contexto;
			if (!ctx) return null;
			const decodificacion = descargarYDecodificar(ctx, ruta);
			let ultimaFuente: AudioBufferSourceNode | null = null;

			return {
				async reproducir(volumen, velocidad = 1) {
					programarInactividad();
					try {
						const buffer = await decodificacion;
						if (!buffer) return;
						if (!(await asegurarCorriendo(ctx))) return;
						cancelarInactividad();
						if (ultimaFuente) {
							const anterior = ultimaFuente;
							ultimaFuente = null;
							anterior.onended = null;
							sonando = Math.max(0, sonando - 1);
							try {
								anterior.stop();
							} catch {
								ultimaFuente = null;
							}
						}
						const ganancia = ctx.createGain();
						ganancia.gain.value = volumen;
						const fuente = ctx.createBufferSource();
						fuente.buffer = buffer;
						fuente.playbackRate.value = velocidad;
						fuente.connect(ganancia);
						ganancia.connect(ctx.destination);
						ultimaFuente = fuente;
						fuente.onended = () => {
							if (ultimaFuente === fuente) ultimaFuente = null;
							sonando = Math.max(0, sonando - 1);
							if (sonando === 0) {
								if (estaOculta()) {
									cancelarInactividad();
									suspender();
								} else {
									programarInactividad();
								}
							}
						};
						sonando += 1;
						fuente.start();
					} catch {
						return;
					}
				}
			};
		}
	};
}

export const reproductorDeAudio = crearReproductorDeAudio();
