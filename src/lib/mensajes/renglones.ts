import { plural } from './plural';

export const TEXTOS_DE_RENGLONES = {
	fecha: (fecha: string) => fecha.charAt(0).toUpperCase() + fecha.slice(1),
	a: (precio: string) => `a ${precio}`,
	cantidadYNombre: (cantidad: number, nombre: string) => `${cantidad} ${nombre}`,
	por: (cantidad: string) => `por ${cantidad}`,
	porPieza: 'por pieza',
	porTanda: 'por tanda',
	porUnidad: 'por unidad',
	cadaUno: 'cada uno',
	aprox: 'aprox.',
	piezas: (cantidad: number) => `${plural(cantidad, 'pieza', 'piezas')}.`,
	ingredienteFaltante: 'Ingrediente faltante',
	unidadesAPrecio: (cantidad: number, precio: string) =>
		`${plural(cantidad, 'unidad', 'unidades')} a ${precio}`,
	masGastos: (base: string, gastos: string) => `${base}, más ${gastos} de gastos`,
	totalEstimado: 'Total estimado'
};
