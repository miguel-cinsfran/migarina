import { siguienteGesto } from '$lib/dominio/miga';
import { guardarTexto, leerTexto } from '$lib/preferencias/guardadas';

export interface Cancion {
	nombre: string;
	trozos: number;
}

export const CANCIONES: readonly Cancion[] = [
	{ nombre: 'guarania-c', trozos: 9 },
	{ nombre: 'bossa-a', trozos: 9 },
	{ nombre: 'bolero-trio-1', trozos: 8 },
	{ nombre: 'bolero-trio-2', trozos: 9 },
	{ nombre: 'bolero-filin-2', trozos: 9 }
];

export const PASO = 24;
export const SOLAPE = 0.05;

const CLAVE_PENDIENTES = 'musica-pendientes';
const CLAVE_ULTIMA = 'musica-ultima';

export function rutaDeTrozo(cancion: Cancion, indice: number): string {
	return `/musica/${cancion.nombre}-${indice + 1}.ogg`;
}

export function proximaCancion(azar: () => number = Math.random): string {
	const nombres = CANCIONES.map((cancion) => cancion.nombre);
	const guardadas = (leerTexto(CLAVE_PENDIENTES) ?? '')
		.split(',')
		.filter((nombre) => nombres.includes(nombre));
	const ultimaGuardada = leerTexto(CLAVE_ULTIMA);
	const ultima =
		ultimaGuardada !== null && nombres.includes(ultimaGuardada) ? ultimaGuardada : null;
	const paso = siguienteGesto(nombres, guardadas, ultima, azar);
	guardarTexto(CLAVE_PENDIENTES, paso.pendientes.join(','));
	guardarTexto(CLAVE_ULTIMA, paso.elegido);
	return paso.elegido;
}
