// Pila de manejadores del botón Volver visible: el último que se montó
// es el que atiende el atrás del teléfono.
export type ManejadorVolver = () => void;

const pila: ManejadorVolver[] = [];

export function registrarVolver(manejador: ManejadorVolver): void {
	pila.push(manejador);
}

export function quitarVolver(manejador: ManejadorVolver): void {
	const indice = pila.lastIndexOf(manejador);
	if (indice >= 0) pila.splice(indice, 1);
}

export function obtenerVolver(): ManejadorVolver | null {
	return pila.length > 0 ? pila[pila.length - 1] : null;
}

export function reiniciarVolver(): void {
	pila.length = 0;
}
