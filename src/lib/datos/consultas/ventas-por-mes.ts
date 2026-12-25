import { resumenDeVentas, type ResumenDeVentas } from '$lib/dominio/pedidos';
import {
	productosDelMes,
	rangoDeClaveDeMes,
	ventasPorMes,
	type PedidoVendido,
	type ProductoDelMes,
	type VentasDelMes
} from '$lib/dominio/ventas-por-mes';
import { db as basePredeterminada, type BaseDeDatos } from '../db';

export async function leerPedidosVendidos(
	base: BaseDeDatos = basePredeterminada
): Promise<PedidoVendido[]> {
	const [pedidos, lineas] = await Promise.all([
		base.pedidos.toArray(),
		base.lineasDePedido.toArray()
	]);
	const porPedido = new Map<string, PedidoVendido['lineas']>();
	for (const linea of lineas) {
		const lista = porPedido.get(linea.pedidoId) ?? [];
		lista.push({
			tipo: linea.tipo,
			refId: linea.refId,
			nombre: linea.nombre,
			cantidad: linea.cantidad,
			precioUnitarioCentavos: linea.precioUnitarioCentavos,
			costoUnitarioCc: linea.costoUnitarioCc,
			...(linea.presentacion ? { presentacion: linea.presentacion } : {})
		});
		porPedido.set(linea.pedidoId, lista);
	}
	return pedidos.map((pedido) => ({
		estado: pedido.estado,
		entregadoEn: pedido.entregadoEn,
		lineas: porPedido.get(pedido.id) ?? []
	}));
}

export async function consultarVentasPorMes(
	base: BaseDeDatos = basePredeterminada
): Promise<VentasDelMes[]> {
	return ventasPorMes(await leerPedidosVendidos(base));
}

export type VentasDeUnMes = {
	resumen: ResumenDeVentas;
	productos: ProductoDelMes[];
};

export async function consultarVentasDelMes(
	base: BaseDeDatos = basePredeterminada,
	mes: string
): Promise<VentasDeUnMes | null> {
	const rango = rangoDeClaveDeMes(mes);
	if (!rango) return null;
	const pedidos = await leerPedidosVendidos(base);
	const resumen = resumenDeVentas(pedidos, rango);
	if (resumen.pedidos === 0) return null;
	return { resumen, productos: productosDelMes(pedidos, mes) };
}
