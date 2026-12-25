import { plural } from './plural';

export const TEXTOS_DE_PRESENTACIONES = {
	etiquetaTitulo: 'Presentaciones',
	valorFila: (cantidad: number, unica?: string) =>
		cantidad === 0
			? 'Ninguna'
			: cantidad === 1
				? (unica ?? '1 presentación')
				: plural(cantidad, 'presentación', 'presentaciones'),
	vacia: 'Esta receta no tiene presentaciones.',
	renglon: (nombre: string, piezas: number, precio: string, ganancia = '') =>
		`${nombre}, ${plural(piezas, 'pieza', 'piezas')}, ${precio}.${ganancia ? ` ${ganancia}` : ''}`,
	etiquetaPiezas: 'Piezas',
	etiquetaPrecio: 'Precio',
	botonAgregar: 'Agregar presentación',
	errorNombre: 'Escribe el nombre de la presentación',
	errorNombreRepetido: 'Ya hay una presentación con ese nombre.',
	errorPiezas: 'Escribe un número entero de piezas mayor que cero',
	errorPrecio: 'Escribe un precio mayor que cero',
	quitarDe: (nombre: string) => `Quitar la presentación ${nombre}`,
	preguntaQuitar: (nombre: string) => `¿Quitar la presentación ${nombre}?`,
	opcionDeProducto: (receta: string, presentacion: string) => `${receta}, ${presentacion}`,
	anuncioAgregada: (nombre: string) => `Se agregó la presentación ${nombre}.`,
	anuncioCambiada: (nombre: string) => `Se guardó ${nombre}.`,
	anuncioQuitada: (nombre: string) => `Se quitó la presentación ${nombre}.`
};
