import { plural } from './plural';

export const TEXTOS_DE_VENTAS = {
	titulo: 'Ventas por mes',
	verVentasPorMes: 'Ver ventas por mes',
	cargando: 'Cargando ventas.',
	sinVentas: 'No hay ventas todavía. Aparecen al entregar un pedido.',
	mesVacio: 'No hay ventas en este mes.',
	etiquetaVendido: 'Vendido',
	etiquetaGanancia: 'Ganancia',
	etiquetaSinCosto: 'Sin costo',
	estaSemana: 'Esta semana',
	esteMes: 'Este mes',
	fila: (vendido: string, ganancia: string) => `Vendido ${vendido}, ganancia ${ganancia}`,
	vendido: (importe: string) => `Vendido: ${importe}.`,
	ganancia: (importe: string) => `Ganancia: ${importe}.`,
	pedidosEntregados: (cantidad: number) =>
		`${plural(cantidad, 'pedido entregado', 'pedidos entregados')}.`,
	sinCosto: (cantidad: number) =>
		`La ganancia no cuenta ${plural(cantidad, 'producto sin costo', 'productos sin costo')}.`,
	productosTitulo: 'Productos',
	producto: (cantidad: number, nombre: string, vendido: string, ganancia: string) =>
		`${cantidad} ${nombre}: vendido ${vendido}, ganancia ${ganancia}.`,
	productoSinCosto: (cantidad: number, nombre: string, vendido: string) =>
		`${cantidad} ${nombre}: vendido ${vendido}, sin costo.`
};
