import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { paradaDeVuelta } from './recorrido';
import { marcarProximaComoVolver } from './transicion';

export function irAtras(destino: string, seccion = ''): Promise<void> {
	marcarProximaComoVolver();
	const { ruta } = paradaDeVuelta(destino, seccion);
	return goto(resolve(ruta as '/'));
}
