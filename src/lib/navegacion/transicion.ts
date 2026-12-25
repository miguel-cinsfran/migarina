import { RAICES } from './secciones';

// El botón Volver y el atrás del teléfono llegan al mismo manejador: marcar
// acá la próxima navegación evita que el deslizamiento vaya al revés.
export type SentidoTransicion = 'ninguna' | 'adelante' | 'atras';

let marcaVolver = false;

export function marcarProximaComoVolver(): void {
	marcaVolver = true;
}

export function consumirMarcaVolver(): boolean {
	const marca = marcaVolver;
	marcaVolver = false;
	return marca;
}

export function decidirTransicion(
	origen: string | null,
	destino: string | null,
	tipo: string,
	esVolver: boolean
): SentidoTransicion {
	if (esVolver || tipo === 'popstate') return 'atras';
	if (origen !== null && destino !== null && RAICES.includes(origen) && RAICES.includes(destino))
		return 'ninguna';
	return 'adelante';
}
