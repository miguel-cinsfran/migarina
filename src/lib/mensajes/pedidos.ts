import type { MomentoDeEntrega } from '$lib/interfaz/fechas';
import { plural } from './plural';
import { textoDePresupuesto } from './presupuesto';

function textoDeSinCosto(cantidad: number, separador = ' '): string {
	if (cantidad === 0) return '';
	return `${separador}sin contar ${plural(cantidad, 'producto sin costo', 'productos sin costo')}`;
}

function avisoDeEntrega(d: { cobrado: boolean; importe: string; siguiente: string }): string {
	const cobro = d.importe ? ` ${d.cobrado ? 'Cobrado' : 'Falta cobrar'}: ${d.importe}.` : '';
	return `Pedido entregado.${cobro}${d.siguiente ? ` ${d.siguiente}` : ''}`;
}

function horaEnPalabras(hora: string): string {
	const coincidencia = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hora);
	if (!coincidencia) return '';
	const horas = Number(coincidencia[1]);
	const articulo = horas === 1 || horas === 13 ? 'a la' : 'a las';
	const momento = horas < 6 ? 'madrugada' : horas < 12 ? 'mañana' : horas < 19 ? 'tarde' : 'noche';
	return `${articulo} ${horas % 12 || 12}:${coincidencia[2]} de la ${momento}`;
}

export const TEXTOS_DE_PEDIDOS = {
	clientes: 'Clientes',
	nuevoPedido: 'Nuevo pedido',
	anotarVenta: 'Anotar venta',
	verVentaAnotada: 'Ver la venta anotada',
	ventaAnotada: (cantidad: number, nombre: string, total: string) =>
		`Venta anotada: ${cantidad} ${nombre}, ${total}.`,
	cargando: 'Cargando pedidos.',
	ventasTitulo: 'Ventas',
	resumenSemanaVacio: 'Esta semana: ningún pedido entregado.',
	resumenMesVacio: 'Este mes: ningún pedido entregado.',
	resumenSemana: (cantidad: number, vendido: string, ganancia: string, sinCosto = 0) => {
		const base = `Esta semana: ${plural(cantidad, 'pedido entregado', 'pedidos entregados')}`;
		return `${base}, vendido ${vendido}, ganancia ${ganancia}${textoDeSinCosto(sinCosto)}.`;
	},
	resumenMes: (cantidad: number, vendido: string, ganancia: string, sinCosto = 0) => {
		const base = `Este mes: ${plural(cantidad, 'pedido entregado', 'pedidos entregados')}`;
		return `${base}, vendido ${vendido}, ganancia ${ganancia}${textoDeSinCosto(sinCosto)}.`;
	},
	pendientesTitulo: 'Pendientes',
	porCobrarTitulo: 'Por cobrar',
	entregadosTitulo: 'Entregados',
	valorPendientes: (cantidad: number, atrasados: number) => {
		if (cantidad === 0) return 'Ninguno';
		const base = plural(cantidad, 'pedido', 'pedidos');
		return atrasados > 0 ? `${base}, ${plural(atrasados, 'atrasado', 'atrasados')}` : base;
	},
	valorPorCobrar: (cantidad: number, total: string) =>
		cantidad === 0 ? 'Nada por cobrar' : `${plural(cantidad, 'pedido', 'pedidos')}, ${total}`,
	valorEntregados: (cantidad: number) =>
		cantidad === 0 ? 'Ninguno todavía' : plural(cantidad, 'pedido', 'pedidos'),
	totalPorCobrar: (total: string) => `En total: ${total}.`,
	sinPendientes: 'No hay pedidos pendientes.',
	sinPorCobrar: 'Nada por cobrar.',
	sinEntregados: 'No hay pedidos entregados.',
	sinCliente: 'Sin cliente',
	horaEnPalabras,
	marcaAtrasado: 'Atrasado',
	marcaHoy: 'Hoy',
	entregaCuando: (momento: MomentoDeEntrega, dia: string, hora = ''): string => {
		if (momento === 'hoy') return `Entrega hoy${hora}.`;
		if (momento === 'manana') return `Entrega mañana${hora}.`;
		if (momento === 'atrasado') return `Atrasado, era el ${dia}${hora}.`;
		return `Entrega el ${dia}${hora}.`;
	},
	lugar: (lugar: string) => `Lugar: ${lugar}.`,
	envio: (importe: string) => `Envío: ${importe}.`,
	entregadoEl: (fecha: string) => `Entregado el ${fecha}.`,
	tituloEntregado: (fecha: string) => `Entregado el ${fecha}`,
	tituloSinFecha: 'Sin fecha de entrega',
	totalSolo: (total: string) => `Total ${total}.`,
	totalYCobro: (total: string, saldo: string | null) =>
		saldo === null ? `Total ${total}, cobrado.` : `Total ${total}, falta cobrar ${saldo}.`,
	detalleDe: (entrega: string, cobro: string) => `${entrega} ${cobro}`,
	fichaDe: (nombre: string, detalle: string) => `${nombre}. ${detalle}`,
	valorClientes: 'Sus datos y sus pedidos',
	valorPrecios: 'Para compartir',
	nombreMostrado: (nombre: string | null) => nombre ?? 'Sin cliente',
	etiquetaCliente: 'Cliente',
	opcionClienteNuevo: 'Cliente nuevo',
	etiquetaNombreCliente: 'Nombre del cliente',
	etiquetaFecha: 'Fecha de entrega, opcional',
	etiquetaHora: 'Hora de entrega, opcional',
	etiquetaLugar: 'Lugar de entrega, opcional',
	etiquetaEnvio: 'Costo de envío, opcional',
	etiquetaAdelanto: 'Adelanto, opcional',
	etiquetaNotas: 'Notas, opcional',
	etiquetaRepite: 'Se repite',
	opcionNoSeRepite: 'No se repite',
	opcionCadaSemana: 'Cada semana',
	opcionCadaDosSemanas: 'Cada dos semanas',
	seRepiteCada: (cada: 1 | 2) =>
		cada === 1 ? 'Se repite cada semana.' : 'Se repite cada dos semanas.',
	siguienteDe: (momento: MomentoDeEntrega, dia: string, omitidas: string[]) =>
		`El siguiente es para ${momento === 'manana' ? 'mañana' : `el ${dia}`}${
			omitidas.length ? `, sin ${new Intl.ListFormat('es').format(omitidas)}` : ''
		}.`,
	botonCrear: 'Crear pedido',
	errorNombreCliente: 'Escribe el nombre del cliente',
	errorMonto: 'Escribe un monto válido',
	tituloDe: (nombre: string | null) =>
		nombre === null ? 'Pedido sin cliente' : `Pedido de ${nombre}`,
	detalleTituloDefecto: 'Pedido',
	noEncontradoTitulo: 'Pedido no encontrado',
	noEncontradoTexto: 'El pedido que buscas no existe.',
	sinFecha: 'Sin fecha de entrega.',
	faltaElegirProductos: 'Falta elegir productos.',
	botonElegirProductos: 'Elegir productos',
	etiquetaTotal: 'Total:',
	cobradoTodo: 'Cobrado.',
	cobradoConSobra: (importe: string) => `Cobrado. Sobran ${importe}.`,
	cobrado: (importe: string) => `Cobrado: ${importe}.`,
	saldo: (importe: string) => `Falta cobrar: ${importe}.`,
	ganancia: (importe: string, sinCosto = 0) =>
		`Ganancia: ${importe}${textoDeSinCosto(sinCosto, ', ')}.`,
	cuentasTitulo: 'Cuentas',
	accionesTitulo: 'Más acciones',
	notas: (texto: string) => `Notas: ${texto}`,
	lineasTitulo: 'Lo que lleva',
	lineasVacias: 'Este pedido no tiene productos.',
	linea: (cantidad: number, nombre: string, precio: string, subtotal: string) =>
		`${cantidad} ${nombre} a ${precio}: ${subtotal}`,
	quitarDe: (nombre: string) => `Quitar ${nombre}`,
	etiquetaCantidad: 'Cantidad',
	etiquetaPrecioUnitario: 'Precio por unidad',
	botonGuardar: 'Guardar',
	errorCantidadEntera: 'Escribe un número entero mayor que cero',
	agregarTitulo: 'Agregar al pedido',
	etiquetaProducto: 'Producto',
	grupoRecetas: 'Recetas',
	grupoMercancias: 'Mercancías',
	eligeProducto: 'Elige un producto',
	etiquetaPrecioOpcional: 'Precio por unidad, opcional',
	ayudaPrecio: 'Si lo dejas vacío, se usa el precio sugerido.',
	ayudaPrecioSugerido: (precio: string) =>
		`Si lo dejas vacío, se usa el precio sugerido: ${precio}.`,
	ayudaPrecioSinSugerido: 'Este producto no tiene precio calculado. Escribe uno.',
	errorPrecioRequerido: 'Escribe el precio',
	errorAgregar: 'No se pudo agregar.',
	botonAgregar: 'Agregar',
	sinProductos: 'No hay recetas ni mercancías para agregar.',
	botonCompartir: 'Compartir presupuesto',
	botonRepetir: 'Repetir pedido',
	repetido: 'Pedido repetido, sin fecha de entrega.',
	repetidoSin: (nombres: string[]) => {
		const ultimo = nombres[nombres.length - 1];
		const lista = nombres.length === 1 ? ultimo : `${nombres.slice(0, -1).join(', ')} y ${ultimo}`;
		const verbo = nombres.length === 1 ? 'ya no existe' : 'ya no existen';
		return `Pedido repetido sin ${lista}, que ${verbo}.`;
	},
	errorRepetir: 'No se pudo repetir el pedido.',
	botonVerCliente: 'Ver cliente',
	botonEntregado: 'Marcar como entregado',
	botonPendiente: 'Volver a pendiente',
	botonRegistrarCobro: 'Registrar cobro',
	botonVerPagos: 'Ver pagos',
	tituloCobrosDe: (nombre: string | null) =>
		nombre === null ? 'Cobros del pedido sin cliente' : `Cobros del pedido de ${nombre}`,
	pagosTitulo: 'Pagos',
	pagosVacio: 'Todavía no hay pagos.',
	etiquetaFechaPago: 'Fecha del pago',
	errorFechaPago: 'Elige una fecha',
	renglonPago: (importe: string, fecha: string) => `${importe}, ${fecha}`,
	nombreQuitarPago: (importe: string, fecha: string) => `Quitar el pago de ${importe} del ${fecha}`,
	preguntaQuitarPago: (importe: string, fecha: string) =>
		`¿Quitar el pago de ${importe} del ${fecha}?`,
	cobroRegistradoFalta: (cobrado: string, falta: string) =>
		`Se cobraron ${cobrado}. Falta cobrar: ${falta}.`,
	cobroRegistradoCobrado: (cobrado: string) => `Se cobraron ${cobrado}. Pedido cobrado.`,
	pagoGuardado: (falta: string) => `Pago guardado. Falta cobrar: ${falta}.`,
	pagoGuardadoCobrado: 'Pago guardado. Cobrado.',
	pagoQuitado: (falta: string) => `Pago quitado. Falta cobrar: ${falta}.`,
	pagoQuitadoCobrado: 'Pago quitado. Cobrado.',
	botonEditarProductos: 'Editar productos',
	botonEditarDatos: 'Editar datos del pedido',
	tituloProductosDe: (nombre: string | null) =>
		nombre === null ? 'Productos del pedido sin cliente' : `Productos del pedido de ${nombre}`,
	tituloDatosDe: (nombre: string | null) =>
		nombre === null ? 'Datos del pedido sin cliente' : `Datos del pedido de ${nombre}`,
	botonSiCobrado: 'Sí, cobrado',
	botonTodaviaNo: 'Todavía no',
	preguntaCobro: (saldo: string) => `Falta cobrar ${saldo}. ¿Lo cobraste al entregar?`,
	eliminarEtiqueta: 'Borrar pedido',
	eliminarPregunta: '¿Borrar este pedido? Se borra también todo lo que lleva.',
	anuncioAgregada: (cantidad: number, nombre: string, total: string) =>
		`Se agregó ${cantidad} ${nombre}. Total ${total}.`,
	anuncioSumada: (cantidad: number, nombre: string, total: string) =>
		`Ahora son ${cantidad} ${nombre}. Total ${total}.`,
	anuncioQuitada: (nombre: string, total: string) => `Se quitó ${nombre}. Total ${total}.`,
	cambiosGuardados: (total: string) => `Cambios guardados. Total ${total}.`,
	pedidoGuardado: 'Pedido guardado.',
	avisoDeEntrega,
	pedidoPendiente: 'Pedido pendiente.',
	presupuestoCopiado: 'Presupuesto copiado.',
	errorCompartir: 'No se pudo compartir el presupuesto.',
	presupuesto: textoDePresupuesto
};
