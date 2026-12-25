import type { Unidad } from './tipos';
import { interpretarCantidad } from './entrada';

// Escala la cantidad de una línea al factor pedido, según su unidad.
export function escalarCantidad(cantidad: number, unidad: Unidad, factor: number): number {
	if (cantidad <= 0) return 0;
	if (unidad === 'g' || unidad === 'ml') {
		return Math.max(1, Math.round(cantidad * factor));
	}
	if (unidad === 'u') {
		return Math.max(0.5, Math.round(cantidad * factor * 2) / 2);
	}
	return Math.round(cantidad * factor * 100) / 100;
}

// Las piezas que salen se redondean hacia abajo: no se promete una pieza que no sale.
export function piezasEscaladas(piezas: number, factor: number): number {
	if (piezas <= 0) return 0;
	return Math.floor(piezas * factor);
}

// La opción elegida más el texto libre dan el factor que escala la
// receta. Las opciones fijas traen su valor y la libre se lee como
// cantidad, con coma o punto, mayor que cero.
export function factorDeTandas(opcion: string, textoLibre: string): number | null {
	if (opcion !== 'otra') {
		const fijo = Number(opcion);
		return Number.isFinite(fijo) && fijo > 0 ? fijo : null;
	}
	return interpretarCantidad(textoLibre);
}

// Arma la lista escalada que muestra la pantalla de ver la receta.
export function escalarLineas<T extends { cantidad: number; unidad: Unidad }>(
	lineas: T[],
	factor: number
): T[] {
	return lineas.map((linea) => ({
		...linea,
		cantidad: escalarCantidad(linea.cantidad, linea.unidad, factor)
	}));
}
