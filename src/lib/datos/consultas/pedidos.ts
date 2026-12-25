import { estadoDeMascota, type EstadoMascota } from '$lib/dominio/mascota';
import {
	cobradoCentavos,
	pagosDesdeAdelanto,
	rangoDeMes,
	rangoDeSemana,
	resumenDeVentas,
	type ResumenDeVentas,
	saldoCentavos,
	totalACobrarCentavos
} from '$lib/dominio/pedidos';
import { db as basePredeterminada, type BaseDeDatos, type LineaDePedido, type Pedido } from '../db';
import { idNuevo } from './comun';
import { leerPedidosVendidos } from './ventas-por-mes';

export type DatosDePedido = {
	clienteId: string | null;
	fechaEntrega: string;
	horaEntrega?: string;
	lugarEntrega?: string;
	envioCentavos?: number;
	adelantoCentavos: number;
	notas: string;
	creadoEn?: number;
	repiteCada?: 1 | 2;
};

export type DatosEditadosDePedido = Omit<DatosDePedido, 'adelantoCentavos' | 'creadoEn'>;

function comprobarFechaEntrega(fechaEntrega: string): void {
	if (fechaEntrega !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(fechaEntrega)) {
		throw new Error('La fecha de entrega debe ser AAAA-MM-DD o estar vacía');
	}
}

function comprobarHoraEntrega(horaEntrega: string): void {
	if (horaEntrega !== '' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(horaEntrega)) {
		throw new Error('La hora de entrega debe ser HH:MM o estar vacía');
	}
}

function comprobarEnvioCentavos(envioCentavos: number): void {
	if (!Number.isInteger(envioCentavos) || envioCentavos < 0) {
		throw new Error('El envío debe ser un entero mayor o igual a cero');
	}
}

function comprobarRepiteCada(repiteCada: 1 | 2 | undefined): void {
	if (repiteCada !== undefined && repiteCada !== 1 && repiteCada !== 2) {
		throw new Error('La repetición debe ser cada semana o cada dos semanas');
	}
}

async function comprobarClienteExiste(base: BaseDeDatos, clienteId: string | null): Promise<void> {
	if (clienteId !== null && !(await base.clientes.get(clienteId))) {
		throw new Error(`No existe el cliente ${clienteId}`);
	}
}

export async function crearPedido(
	base: BaseDeDatos = basePredeterminada,
	datos: DatosDePedido
): Promise<string> {
	comprobarFechaEntrega(datos.fechaEntrega);
	const horaEntrega = datos.horaEntrega ?? '';
	comprobarHoraEntrega(horaEntrega);
	const envioCentavos = datos.envioCentavos ?? 0;
	comprobarEnvioCentavos(envioCentavos);
	if (!Number.isInteger(datos.adelantoCentavos) || datos.adelantoCentavos < 0) {
		throw new Error('El adelanto debe ser un entero mayor o igual a cero');
	}
	await comprobarClienteExiste(base, datos.clienteId);
	comprobarRepiteCada(datos.repiteCada);
	const id = idNuevo();
	const creadoEn = datos.creadoEn ?? Date.now();
	const repiteCada = datos.fechaEntrega === '' ? undefined : datos.repiteCada;
	await base.pedidos.add({
		id,
		clienteId: datos.clienteId,
		fechaEntrega: datos.fechaEntrega,
		horaEntrega: datos.fechaEntrega === '' ? '' : horaEntrega,
		lugarEntrega: datos.lugarEntrega ?? '',
		envioCentavos,
		pagos: pagosDesdeAdelanto(datos.adelantoCentavos, creadoEn, id),
		notas: datos.notas,
		estado: 'pendiente',
		creadoEn,
		entregadoEn: null,
		...(repiteCada === undefined ? {} : { repiteCada })
	});
	return id;
}

export async function obtenerPedido(
	base: BaseDeDatos = basePredeterminada,
	id: string
): Promise<Pedido | undefined> {
	return base.pedidos.get(id);
}

export async function actualizarPedido(
	base: BaseDeDatos = basePredeterminada,
	id: string,
	datos: DatosEditadosDePedido
): Promise<void> {
	const pedido = await base.pedidos.get(id);
	if (!pedido) throw new Error(`No existe el pedido ${id}`);
	comprobarFechaEntrega(datos.fechaEntrega);
	const horaEntrega = datos.horaEntrega ?? '';
	comprobarHoraEntrega(horaEntrega);
	const envioCentavos = datos.envioCentavos ?? 0;
	comprobarEnvioCentavos(envioCentavos);
	await comprobarClienteExiste(base, datos.clienteId);
	comprobarRepiteCada(datos.repiteCada);
	const repiteCada = datos.fechaEntrega === '' ? undefined : datos.repiteCada;
	const actualizado: Pedido = {
		...pedido,
		...datos,
		horaEntrega: datos.fechaEntrega === '' ? '' : horaEntrega,
		lugarEntrega: datos.lugarEntrega ?? '',
		envioCentavos
	};
	delete actualizado.repiteCada;
	if (repiteCada !== undefined) actualizado.repiteCada = repiteCada;
	await base.pedidos.put(actualizado);
}

export async function eliminarPedido(
	base: BaseDeDatos = basePredeterminada,
	id: string
): Promise<void> {
	await base.transaction('rw', base.pedidos, base.lineasDePedido, async () => {
		await base.lineasDePedido.where('pedidoId').equals(id).delete();
		await base.pedidos.delete(id);
	});
}

export type PedidoListado = Pedido & {
	nombreCliente: string | null;
	telefonoCliente: string;
	totalCentavos: number;
	saldoCentavos: number;
	cantidadLineas: number;
};

export async function listarPedidos(
	base: BaseDeDatos = basePredeterminada
): Promise<PedidoListado[]> {
	const [pedidos, clientes, lineas] = await Promise.all([
		base.pedidos.toArray(),
		base.clientes.toArray(),
		base.lineasDePedido.toArray()
	]);
	const porCliente = new Map(clientes.map((cliente) => [cliente.id, cliente]));
	const porPedido = new Map<string, LineaDePedido[]>();
	for (const linea of lineas) {
		const lista = porPedido.get(linea.pedidoId) ?? [];
		lista.push(linea);
		porPedido.set(linea.pedidoId, lista);
	}
	const listados = pedidos.map((pedido) => {
		const propias = porPedido.get(pedido.id) ?? [];
		const cliente = pedido.clienteId ? porCliente.get(pedido.clienteId) : undefined;
		const total = totalACobrarCentavos(propias, pedido.envioCentavos);
		return {
			...pedido,
			nombreCliente: cliente?.nombre ?? null,
			telefonoCliente: cliente?.telefono ?? '',
			totalCentavos: total,
			saldoCentavos: saldoCentavos(total, cobradoCentavos(pedido.pagos)),
			cantidadLineas: propias.length
		};
	});
	const pendientes = listados
		.filter((pedido) => pedido.estado === 'pendiente')
		.sort((a, b) => {
			if (a.fechaEntrega !== b.fechaEntrega) {
				if (a.fechaEntrega === '') return 1;
				if (b.fechaEntrega === '') return -1;
				return a.fechaEntrega < b.fechaEntrega ? -1 : 1;
			}
			if (a.horaEntrega === b.horaEntrega) return 0;
			if (a.horaEntrega === '') return 1;
			if (b.horaEntrega === '') return -1;
			return a.horaEntrega < b.horaEntrega ? -1 : 1;
		});
	// Los entregados ya no se ordenan por entrega prevista sino por entrega real.
	const entregados = listados
		.filter((pedido) => pedido.estado === 'entregado')
		.sort((a, b) => (b.entregadoEn ?? -1) - (a.entregadoEn ?? -1));
	return [...pendientes, ...entregados];
}

export async function leerEstadoDeMascota(
	base: BaseDeDatos = basePredeterminada,
	ahora = Date.now()
): Promise<EstadoMascota> {
	const pedidos = await listarPedidos(base);
	return estadoDeMascota(pedidos, ahora);
}

export async function listarPedidosDeCliente(
	base: BaseDeDatos = basePredeterminada,
	clienteId: string
): Promise<PedidoListado[]> {
	// El orden es el mismo de Pedidos: pendientes primero y luego entregados.
	const todos = await listarPedidos(base);
	return todos.filter((pedido) => pedido.clienteId === clienteId);
}

export async function marcarEntregado(
	base: BaseDeDatos = basePredeterminada,
	pedidoId: string,
	fecha: number = Date.now(),
	cobrarSaldo = false
): Promise<void> {
	await base.transaction('rw', base.pedidos, base.lineasDePedido, async () => {
		const actual = await base.pedidos.get(pedidoId);
		if (!actual) throw new Error(`No existe el pedido ${pedidoId}`);
		// Sin líneas no hay venta que registrar: se avisa en vez de entregar.
		const lineas = await base.lineasDePedido.where('pedidoId').equals(pedidoId).toArray();
		if (lineas.length === 0) throw new Error(`El pedido ${pedidoId} no tiene productos`);
		const saldo = saldoCentavos(
			totalACobrarCentavos(lineas, actual.envioCentavos),
			cobradoCentavos(actual.pagos)
		);
		const pagos =
			cobrarSaldo && saldo > 0
				? [...actual.pagos, { id: idNuevo(), montoCentavos: saldo, fecha }]
				: actual.pagos;
		await base.pedidos.put({
			...actual,
			pagos,
			estado: 'entregado',
			entregadoEn: fecha
		});
	});
}

export async function volverAPendiente(
	base: BaseDeDatos = basePredeterminada,
	pedidoId: string
): Promise<void> {
	const pedido = await base.pedidos.get(pedidoId);
	if (!pedido) throw new Error(`No existe el pedido ${pedidoId}`);
	await base.pedidos.put({ ...pedido, estado: 'pendiente', entregadoEn: null });
}

export type ResumenDeVentasConRango = ResumenDeVentas & { desde: number; hasta: number };

export async function resumenDeVentasActual(
	base: BaseDeDatos = basePredeterminada,
	ahora: Date
): Promise<{ semana: ResumenDeVentasConRango; mes: ResumenDeVentasConRango }> {
	const paraResumen = await leerPedidosVendidos(base);
	const semana = rangoDeSemana(ahora);
	const mes = rangoDeMes(ahora);
	return {
		semana: { ...semana, ...resumenDeVentas(paraResumen, semana) },
		mes: { ...mes, ...resumenDeVentas(paraResumen, mes) }
	};
}
