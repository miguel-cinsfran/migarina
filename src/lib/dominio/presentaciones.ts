import { aCc } from './dinero';
import type { PresentacionDeLinea } from './tipos';

type LineaConPresentacion = {
	cantidad: number;
	nombre: string;
	presentacion?: PresentacionDeLinea;
};

export function piezasDeLinea(
	linea: Pick<LineaConPresentacion, 'cantidad' | 'presentacion'>
): number {
	return linea.cantidad * (linea.presentacion?.piezas ?? 1);
}

export function nombreDeLinea(
	linea: Pick<LineaConPresentacion, 'nombre' | 'presentacion'>
): string {
	return linea.presentacion ? `${linea.nombre}, ${linea.presentacion.nombre}` : linea.nombre;
}

export function gananciaDePresentacionCc(
	precioCentavos: number,
	porPiezaCc: number,
	piezas: number
): number {
	return aCc(precioCentavos) - porPiezaCc * piezas;
}
