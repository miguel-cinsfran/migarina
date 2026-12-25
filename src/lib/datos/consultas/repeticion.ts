import { fechaSiguiente } from '$lib/dominio/repeticion';
import { db as basePredeterminada, type BaseDeDatos } from '../db';
import { copiarPedido, TABLAS_DE_LINEAS } from './lineas-de-pedido';
import { marcarEntregado } from './pedidos';

export async function entregarPedido(
	base: BaseDeDatos = basePredeterminada,
	pedidoId: string,
	fecha: number = Date.now(),
	cobrarSaldo = false
): Promise<{ siguiente: { id: string; fechaEntrega: string; omitidas: string[] } | null }> {
	return base.transaction(
		'rw',
		TABLAS_DE_LINEAS.map((tabla) => base[tabla]),
		async () => {
			await marcarEntregado(base, pedidoId, fecha, cobrarSaldo);
			const entregado = await base.pedidos.get(pedidoId);
			if (!entregado?.repiteCada || entregado.fechaEntrega === '' || entregado.siguienteId) {
				return { siguiente: null };
			}
			const fechaEntrega = fechaSiguiente(entregado.fechaEntrega, entregado.repiteCada, fecha);
			const copia = await copiarPedido(base, pedidoId, fecha, {
				fechaEntrega,
				horaEntrega: entregado.horaEntrega,
				repiteCada: entregado.repiteCada
			});
			await base.pedidos.update(pedidoId, { siguienteId: copia.id });
			return {
				siguiente: { id: copia.id, fechaEntrega, omitidas: copia.omitidas }
			};
		}
	);
}
