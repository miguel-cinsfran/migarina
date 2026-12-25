import { aCc } from './dinero';

export type LineaParaPedido = {
	cantidad: number;
	precioUnitarioCentavos: number;
	costoUnitarioCc: number | null;
};

export type RangoDeVentas = { desde: number; hasta: number };

export type PedidoParaResumen = {
	estado: 'pendiente' | 'entregado';
	entregadoEn: number | null;
	lineas: LineaParaPedido[];
};

export type ResumenDeVentas = {
	pedidos: number;
	cobradoCentavos: number;
	costoCc: number;
	gananciaCc: number;
	sinCosto: number;
};

export function totalDePedidoCentavos(lineas: LineaParaPedido[]): number {
	let total = 0;
	for (const linea of lineas) total += linea.precioUnitarioCentavos * linea.cantidad;
	return total;
}

export function totalACobrarCentavos(lineas: LineaParaPedido[], envioCentavos: number): number {
	return totalDePedidoCentavos(lineas) + envioCentavos;
}

export function costoDePedidoCc(lineas: LineaParaPedido[]): number {
	let total = 0;
	for (const linea of lineas) {
		if (linea.costoUnitarioCc !== null) total += linea.costoUnitarioCc * linea.cantidad;
	}
	return total;
}

export function gananciaDePedidoCc(lineas: LineaParaPedido[]): number {
	let total = 0;
	for (const linea of lineas) {
		if (linea.costoUnitarioCc === null) continue;
		total +=
			aCc(linea.precioUnitarioCentavos * linea.cantidad) - linea.costoUnitarioCc * linea.cantidad;
	}
	return total;
}

export type Pago = {
	id: string;
	montoCentavos: number;
	fecha: number;
};

export function cobradoCentavos(pagos: Pago[]): number {
	let total = 0;
	for (const pago of pagos) total += pago.montoCentavos;
	return total;
}

export function pagosRecientesPrimero(pagos: Pago[]): Pago[] {
	return pagos
		.map((pago, indice) => ({ pago, indice }))
		.sort((a, b) => b.pago.fecha - a.pago.fecha || b.indice - a.indice)
		.map(({ pago }) => pago);
}

export function pagosDesdeAdelanto(
	adelantoCentavos: number,
	creadoEn: number,
	pedidoId: string
): Pago[] {
	if (adelantoCentavos <= 0) return [];
	return [{ id: `${pedidoId}-adelanto`, montoCentavos: adelantoCentavos, fecha: creadoEn }];
}

export function convertirPedido<
	T extends { id: string; creadoEn: number; adelantoCentavos: number }
>(pedido: T): Omit<T, 'adelantoCentavos'> & { pagos: Pago[] } {
	const { adelantoCentavos, ...resto } = pedido;
	return {
		...resto,
		pagos: pagosDesdeAdelanto(adelantoCentavos, pedido.creadoEn, pedido.id)
	};
}

export function saldoCentavos(totalCentavos: number, cobrado: number): number {
	const falta = totalCentavos - cobrado;
	return falta < 0 ? 0 : falta;
}

export function sobraCentavos(totalCentavos: number, cobrado: number): number {
	const sobra = cobrado - totalCentavos;
	return sobra < 0 ? 0 : sobra;
}

export type PedidoConSaldo = {
	estado: 'pendiente' | 'entregado';
	entregadoEn: number | null;
	saldoCentavos: number;
};

export function pedidosPorCobrar<T extends PedidoConSaldo>(pedidos: T[]): T[] {
	return pedidos
		.filter((pedido) => pedido.estado === 'entregado' && pedido.saldoCentavos > 0)
		.sort((a, b) => (a.entregadoEn ?? 0) - (b.entregadoEn ?? 0));
}

export function rangoDeSemana(fecha: Date): RangoDeVentas {
	const desde = new Date(fecha);
	desde.setHours(0, 0, 0, 0);
	// getDay vale 0 el domingo: con este resto el lunes queda a distancia 0.
	const distanciaAlLunes = (desde.getDay() + 6) % 7;
	desde.setDate(desde.getDate() - distanciaAlLunes);
	const hasta = new Date(desde);
	hasta.setDate(hasta.getDate() + 6);
	hasta.setHours(23, 59, 59, 999);
	return { desde: desde.getTime(), hasta: hasta.getTime() };
}

export function rangoDeMes(fecha: Date): RangoDeVentas {
	const desde = new Date(fecha.getFullYear(), fecha.getMonth(), 1, 0, 0, 0, 0);
	const hasta = new Date(fecha.getFullYear(), fecha.getMonth() + 1, 0, 23, 59, 59, 999);
	return { desde: desde.getTime(), hasta: hasta.getTime() };
}

export function resumenDeVentas(
	pedidos: PedidoParaResumen[],
	rango: RangoDeVentas
): ResumenDeVentas {
	let cantidad = 0;
	let cobradoCentavos = 0;
	let costoCc = 0;
	let gananciaCc = 0;
	let sinCosto = 0;
	for (const pedido of pedidos) {
		if (pedido.estado !== 'entregado' || pedido.entregadoEn === null) continue;
		if (pedido.entregadoEn < rango.desde || pedido.entregadoEn > rango.hasta) continue;
		cantidad += 1;
		cobradoCentavos += totalDePedidoCentavos(pedido.lineas);
		costoCc += costoDePedidoCc(pedido.lineas);
		gananciaCc += gananciaDePedidoCc(pedido.lineas);
		for (const linea of pedido.lineas) if (linea.costoUnitarioCc === null) sinCosto += 1;
	}
	return {
		pedidos: cantidad,
		cobradoCentavos,
		costoCc,
		gananciaCc,
		sinCosto
	};
}
