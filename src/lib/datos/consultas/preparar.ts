import {
	loQueHayQuePreparar,
	type LineaParaPreparar,
	type PedidoParaPreparar
} from '$lib/dominio/preparar';
import { db as basePredeterminada, type BaseDeDatos } from '../db';

export async function prepararPedidosPendientes(
	base: BaseDeDatos = basePredeterminada,
	ahora = Date.now()
): Promise<ReturnType<typeof loQueHayQuePreparar>> {
	const pedidosGuardados = await base.pedidos.where('estado').equals('pendiente').toArray();
	if (pedidosGuardados.length === 0) return [];
	const lineasGuardadas = await base.lineasDePedido.toArray();
	const porPedido = new Map<string, LineaParaPreparar[]>();
	for (const linea of lineasGuardadas) {
		if (linea.cantidad <= 0) continue;
		const lineas = porPedido.get(linea.pedidoId) ?? [];
		lineas.push({
			tipo: linea.tipo,
			refId: linea.refId,
			nombre: linea.nombre,
			cantidad: linea.cantidad,
			...(linea.presentacion ? { presentacion: linea.presentacion } : {})
		});
		porPedido.set(linea.pedidoId, lineas);
	}
	const pedidos: PedidoParaPreparar[] = pedidosGuardados
		.map((pedido) => ({ ...pedido, lineas: porPedido.get(pedido.id) ?? [] }))
		.filter((pedido) => pedido.lineas.length > 0);
	if (pedidos.length === 0) return [];
	const recetas = await base.recetas.toArray();
	return loQueHayQuePreparar(pedidos, recetas, ahora);
}
