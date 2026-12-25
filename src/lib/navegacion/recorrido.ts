import { esRaiz } from './secciones';

export interface Parada {
	ruta: string;
	nombre: string;
}

export const anteriores: Parada[] = [];

function sinConsulta(ruta: string): string {
	return ruta.split('?')[0];
}

export function reiniciarRecorrido(): void {
	anteriores.length = 0;
}

export function registrarPaso(
	desde: string,
	hasta: string,
	esVolver: boolean,
	nombre?: string
): void {
	const origen = sinConsulta(desde);
	const destino = sinConsulta(hasta);
	const texto =
		nombre ??
		(typeof document === 'undefined' ? '' : (document.querySelector('h1')?.textContent ?? ''));

	if (esRaiz(destino)) {
		anteriores.length = 0;
		return;
	}
	const repetida = anteriores.findIndex((parada) => parada.ruta === destino);
	if (repetida >= 0) {
		anteriores.length = repetida;
		return;
	}
	if (esVolver) return;
	if (origen.endsWith('/nuevo') || origen.endsWith('/nueva')) return;
	anteriores.push({ ruta: origen, nombre: texto });
}

export function paradaDeVuelta(destino: string, seccion: string): Parada {
	const ruta = sinConsulta(destino);
	if (ruta.split('/').filter(Boolean).length > 1) return { ruta, nombre: seccion };
	const ultima = anteriores[anteriores.length - 1];
	return ultima ?? { ruta, nombre: seccion };
}
