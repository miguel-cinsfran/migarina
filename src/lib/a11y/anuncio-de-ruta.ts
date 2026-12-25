import { huboAvisoReciente } from './avisar.svelte';
import { consumirSupresionAnuncioDeRuta, hayLlegadaPendiente, llegoALaFila } from './foco';
import { anunciarPolite } from './live-region';

export async function anunciarCambioDeRuta(tope = 2000): Promise<void> {
	if (document.querySelector('h1') === null || hayLlegadaPendiente()) {
		const ruta = location.pathname;
		let esperado = 0;
		// Las pantallas que cargan datos enfocan el h1 después y anunciar antes diría el título de carga.
		while (document.activeElement?.tagName !== 'H1' && !llegoALaFila() && esperado < tope) {
			await new Promise((resolver) => setTimeout(resolver, 50));
			esperado += 50;
			if (location.pathname !== ruta) return;
		}
	}

	const suprimir = consumirSupresionAnuncioDeRuta();
	if (suprimir && document.activeElement?.tagName === 'H1') return;
	if (huboAvisoReciente()) return;
	if (document.title !== '') anunciarPolite(document.title);
}
