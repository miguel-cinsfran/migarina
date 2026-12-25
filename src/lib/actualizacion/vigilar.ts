import { actualizaciones } from './actualizaciones.svelte';

export function vigilarActualizaciones(libre: () => boolean, motor = actualizaciones): () => void {
	const soltarEscuchar = motor.escuchar();
	void motor.alMostrarse();
	const alCambiar = () => {
		if (document.visibilityState === 'visible') void motor.alMostrarse();
		else void motor.alOcultarse(libre());
	};
	document.addEventListener('visibilitychange', alCambiar);
	return () => {
		document.removeEventListener('visibilitychange', alCambiar);
		soltarEscuchar();
	};
}
