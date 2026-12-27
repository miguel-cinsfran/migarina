import { Capacitor, registerPlugin } from '@capacitor/core';

interface Audio {
	otraApp(): Promise<{ sonando: boolean }>;
}

const audio = registerPlugin<Audio>('Audio');
const ESPERA_MS = 300;

export function suenaOtraApp(): Promise<boolean> {
	if (!Capacitor.isNativePlatform()) return Promise.resolve(false);
	let temporizador: ReturnType<typeof setTimeout> | null = null;
	const espera = new Promise<boolean>((resolver) => {
		temporizador = setTimeout(() => resolver(false), ESPERA_MS);
	});
	let consulta: Promise<boolean>;
	try {
		consulta = audio.otraApp().then(
			(respuesta) => respuesta.sonando === true,
			() => false
		);
	} catch {
		consulta = Promise.resolve(false);
	}
	return Promise.race([consulta, espera]).finally(() => {
		if (temporizador !== null) clearTimeout(temporizador);
	});
}
