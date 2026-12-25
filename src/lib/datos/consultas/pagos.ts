import { db as basePredeterminada, type BaseDeDatos } from '../db';
import { idNuevo } from './comun';

export type DatosDePago = {
	montoCentavos: number;
	fecha: number;
};

function comprobarMonto(montoCentavos: number): void {
	if (!Number.isInteger(montoCentavos) || montoCentavos <= 0) {
		throw new Error('El monto debe ser un entero mayor que cero');
	}
}

export async function registrarPago(
	base: BaseDeDatos = basePredeterminada,
	pedidoId: string,
	datos: DatosDePago
): Promise<void> {
	comprobarMonto(datos.montoCentavos);
	await base.transaction('rw', base.pedidos, async () => {
		const pedido = await base.pedidos.get(pedidoId);
		if (!pedido) throw new Error(`No existe el pedido ${pedidoId}`);
		await base.pedidos.put({
			...pedido,
			pagos: [...pedido.pagos, { id: idNuevo(), ...datos }]
		});
	});
}

export async function cambiarPago(
	base: BaseDeDatos = basePredeterminada,
	pedidoId: string,
	pagoId: string,
	datos: DatosDePago
): Promise<void> {
	comprobarMonto(datos.montoCentavos);
	await base.transaction('rw', base.pedidos, async () => {
		const pedido = await base.pedidos.get(pedidoId);
		if (!pedido) throw new Error(`No existe el pedido ${pedidoId}`);
		if (!pedido.pagos.some((pago) => pago.id === pagoId))
			throw new Error(`No existe el pago ${pagoId}`);
		await base.pedidos.put({
			...pedido,
			pagos: pedido.pagos.map((pago) => (pago.id === pagoId ? { ...pago, ...datos } : pago))
		});
	});
}

export async function quitarPago(
	base: BaseDeDatos = basePredeterminada,
	pedidoId: string,
	pagoId: string
): Promise<void> {
	await base.transaction('rw', base.pedidos, async () => {
		const pedido = await base.pedidos.get(pedidoId);
		if (!pedido) throw new Error(`No existe el pedido ${pedidoId}`);
		if (!pedido.pagos.some((pago) => pago.id === pagoId))
			throw new Error(`No existe el pago ${pagoId}`);
		await base.pedidos.put({
			...pedido,
			pagos: pedido.pagos.filter((pago) => pago.id !== pagoId)
		});
	});
}
