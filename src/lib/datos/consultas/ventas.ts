import { nombreDeLinea } from '$lib/dominio/presentaciones';
import { totalACobrarCentavos } from '$lib/dominio/pedidos';
import { db as basePredeterminada, type BaseDeDatos } from '../db';
import {
	TABLAS_DE_LINEAS,
	agregarLineaDePedido,
	type DatosDeLineaDePedido,
	listarLineasDePedido
} from './lineas-de-pedido';
import { crearPedido, marcarEntregado } from './pedidos';

export async function registrarVenta(
	base: BaseDeDatos = basePredeterminada,
	datos: DatosDeLineaDePedido,
	ahora = Date.now()
): Promise<{ id: string; nombre: string; totalCentavos: number }> {
	return base.transaction(
		'rw',
		TABLAS_DE_LINEAS.map((tabla) => base[tabla]),
		async () => {
			const id = await crearPedido(base, {
				clienteId: null,
				fechaEntrega: '',
				adelantoCentavos: 0,
				notas: '',
				creadoEn: ahora
			});
			await agregarLineaDePedido(base, id, datos);
			await marcarEntregado(base, id, ahora, true);
			const lineas = await listarLineasDePedido(base, id);
			return {
				id,
				nombre: nombreDeLinea(lineas[0]),
				totalCentavos: totalACobrarCentavos(lineas, 0)
			};
		}
	);
}
