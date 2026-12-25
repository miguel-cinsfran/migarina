import { plural } from './plural';

export const TEXTOS_DE_MERCANCIAS = {
	descripcion: 'Anota lo que compras para revender.',
	cargando: 'Cargando mercancías.',
	anuncioGuardada: (nombre: string, costo: string, venta: string) =>
		`${nombre}, cada uno cuesta ${costo} y se vende a ${venta}.`,
	listaTitulo: 'Mercancías guardadas',
	listaVacia: 'No hay mercancías.',
	fichaSinCompras: (nombre: string) => `${nombre}, sin compras.`,
	sinComprasDetalle: 'Sin compras.',
	etiquetaPrecioVenta: 'Precio de venta por cada uno:',
	anotarCompra: 'Anotar compra nueva',
	formMercanciaTitulo: 'Agregar mercancía',
	etiquetaNombreMercancia: 'Nombre de la mercancía',
	errorNombre: 'Escribe el nombre de la mercancía',
	etiquetaCantidad: 'Cantidad de unidades',
	errorCantidad: 'Escribe un número entero de unidades',
	etiquetaPrecio: 'Precio pagado por cada unidad',
	gastosViaje: 'Gastos del viaje',
	errorMonto: 'Escribe un monto válido',
	quitarGastoDe: (concepto: string) => `Quitar el gasto ${concepto || 'sin concepto'}`,
	botonQuitarGasto: 'Quitar gasto',
	botonGuardarCompra: 'Guardar compra',
	compraGuardada: 'Compra guardada.',
	botonEditarDatos: 'Editar datos de la mercancía',
	tituloDatosDe: (nombre: string) => `Datos de ${nombre}`,
	comprasTitulo: 'Compras',
	valorCompras: (cantidad: number) =>
		cantidad === 0 ? 'Ninguna' : plural(cantidad, 'compra', 'compras'),
	tituloComprasDe: (nombre: string) => `Compras de ${nombre}`,
	fichaCompra: (fecha: string, cantidad: number, precio: string, gastos: string, costo: string) =>
		`${fecha}: ${plural(cantidad, 'unidad', 'unidades')} a ${precio}, gastos ${gastos}. Cada uno costó ${costo}.`,
	quitarCompraDel: (fecha: string, cantidad: number, precio: string) =>
		`Quitar la compra del ${fecha}, ${plural(cantidad, 'unidad', 'unidades')} a ${precio}`,
	preguntaQuitarCompra: (fecha: string) =>
		`¿Quitar la compra del ${fecha}? Se borran también sus gastos.`,
	detalleTituloDefecto: 'Mercancía',
	noEncontradaTitulo: 'Mercancía no encontrada',
	noEncontradaTexto: 'La mercancía que buscas no existe.',
	fichaDetalle: (
		nombre: string,
		cantidad: number,
		precio: string,
		gastos: string,
		costo: string,
		venta: string
	) =>
		`${nombre}, ${plural(cantidad, 'unidad', 'unidades')} a ${precio}, gastos ${gastos}. Cada uno cuesta ${costo} y se vende a ${venta}.`,
	// La ficha del detalle sin el nombre, que ya dice el título.
	fichaDetalleSinNombre: (cantidad: number, precio: string, gastos: string, costo: string) =>
		`${plural(cantidad, 'unidad', 'unidades')} a ${precio}, gastos ${gastos}. Cada uno cuesta ${costo}.`,
	mercanciaGuardada: 'Mercancía guardada.',
	avisoCompraCorregida: 'Compra corregida.',
	compraQuitada: 'Compra quitada.',
	eliminarEtiqueta: 'Borrar mercancía',
	eliminarPregunta: (nombre: string) => `¿Borrar ${nombre}? Se borran también todas sus compras.`
};
