export interface RegistroDeFuente {
	fuente: AudioBufferSourceNode;
	ganancia: GainNode;
}

export function rampa(ctx: AudioContext, param: AudioParam, objetivo: number, duracion: number) {
	const cuando = ctx.currentTime;
	try {
		param.cancelScheduledValues(cuando);
		param.setValueAtTime(param.value, cuando);
		param.linearRampToValueAtTime(objetivo, cuando + duracion);
	} catch {
		return;
	}
}

export function fijar(ctx: AudioContext, param: AudioParam, valor: number) {
	const cuando = ctx.currentTime;
	try {
		param.cancelScheduledValues(cuando);
		param.setValueAtTime(valor, cuando);
	} catch {
		return;
	}
}

export function rampaEn(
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

export function estaCorriendo(ctx: AudioContext): boolean {
	return ctx.state === 'running';
}

export function suspender(ctx: AudioContext) {
	try {
		void Promise.resolve(ctx.suspend()).catch(() => undefined);
	} catch {
		return;
	}
}

export async function cargarBuffer(
	ctx: AudioContext,
	traer: (ruta: string) => Promise<{ ok: boolean; arrayBuffer(): Promise<ArrayBuffer> }>,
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

export function detenerFuentes(fuentesActivas: Set<RegistroDeFuente>) {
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
