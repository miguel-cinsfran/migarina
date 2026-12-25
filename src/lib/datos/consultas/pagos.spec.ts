import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import {
	actualizarPedido,
	cambiarPago,
	crearPedido,
	listarPedidos,
	marcarEntregado,
	obtenerPedido,
	quitarPago,
	registrarPago,
	resumenDeVentasActual
} from '$lib/datos/consultas';
import { pedidosPorCobrar } from '$lib/dominio/pedidos';
import { BaseDeDatos } from '../db';

let numero = 0;
const bases: BaseDeDatos[] = [];

function baseNueva(): BaseDeDatos {
	const base = new BaseDeDatos(`prueba-pagos-${numero++}`);
	bases.push(base);
	return base;
}

async function pedidoConTotal(base: BaseDeDatos, adelantoCentavos: number, creadoEn = 10) {
	const id = await crearPedido(base, {
		clienteId: null,
		fechaEntrega: '',
		adelantoCentavos,
		notas: '',
		creadoEn
	});
	await base.lineasDePedido.add({
		id: `linea-${id}`,
		pedidoId: id,
		tipo: 'receta',
		refId: 'galletas',
		nombre: 'Galletas',
		cantidad: 24,
		precioUnitarioCentavos: 3550,
		costoUnitarioCc: null,
		creadoEn: creadoEn + 1
	});
	return id;
}

afterEach(async () => {
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

describe('pagos de un pedido', () => {
	it('el adelanto al crear queda como primer pago y no cambia al editar los datos', async () => {
		const base = baseNueva();
		const id = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 10000,
			notas: '',
			creadoEn: 77
		});
		expect((await obtenerPedido(base, id))?.pagos).toEqual([
			{ id: `${id}-adelanto`, montoCentavos: 10000, fecha: 77 }
		]);

		await actualizarPedido(base, id, {
			clienteId: null,
			fechaEntrega: '2026-12-24',
			notas: 'Sin azúcar'
		});
		expect(await obtenerPedido(base, id)).toMatchObject({
			fechaEntrega: '2026-12-24',
			notas: 'Sin azúcar',
			pagos: [{ montoCentavos: 10000, fecha: 77 }]
		});
	});

	it('registra, corrige y quita pagos, y rechaza montos que no sean enteros positivos', async () => {
		const base = baseNueva();
		const id = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: '',
			creadoEn: 10
		});

		await registrarPago(base, id, { montoCentavos: 10000, fecha: 20 });
		await registrarPago(base, id, { montoCentavos: 5000, fecha: 30 });
		const [primero, segundo] = (await obtenerPedido(base, id))!.pagos;
		expect(primero).toMatchObject({ montoCentavos: 10000, fecha: 20 });
		expect(segundo).toMatchObject({ montoCentavos: 5000, fecha: 30 });

		await cambiarPago(base, id, primero.id, { montoCentavos: 7000, fecha: 25 });
		await quitarPago(base, id, segundo.id);
		expect((await obtenerPedido(base, id))?.pagos).toEqual([
			{ id: primero.id, montoCentavos: 7000, fecha: 25 }
		]);

		for (const montoCentavos of [0, -100, 1.5, Number.NaN]) {
			await expect(registrarPago(base, id, { montoCentavos, fecha: 40 })).rejects.toThrow(
				'entero mayor que cero'
			);
			await expect(cambiarPago(base, id, primero.id, { montoCentavos, fecha: 40 })).rejects.toThrow(
				'entero mayor que cero'
			);
		}
		await expect(
			registrarPago(base, 'no-existe', { montoCentavos: 100, fecha: 1 })
		).rejects.toThrow('No existe el pedido no-existe');
		await expect(
			cambiarPago(base, id, 'no-existe', { montoCentavos: 100, fecha: 1 })
		).rejects.toThrow('No existe el pago no-existe');
		await expect(quitarPago(base, id, 'no-existe')).rejects.toThrow('No existe el pago no-existe');
	});

	it('entregar con Sí, cobrado agrega un pago por el saldo y ninguno si ya está cobrado', async () => {
		const base = baseNueva();
		const id = await pedidoConTotal(base, 20000);
		await marcarEntregado(base, id, 77, true);

		const pagos = (await obtenerPedido(base, id))!.pagos;
		expect(pagos).toHaveLength(2);
		expect(pagos[0]).toMatchObject({ montoCentavos: 20000, fecha: 10 });
		expect(pagos[1]).toMatchObject({ montoCentavos: 65200, fecha: 77 });
		const [listado] = await listarPedidos(base);
		expect(listado.saldoCentavos).toBe(0);

		await marcarEntregado(base, id, 88, true);
		expect((await obtenerPedido(base, id))?.pagos).toEqual(pagos);
	});

	it('suma el envío al total y al saldo sin cambiar lo vendido ni la ganancia', async () => {
		const base = baseNueva();
		const id = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '',
			envioCentavos: 4000,
			adelantoCentavos: 10000,
			notas: '',
			creadoEn: 10
		});
		await base.lineasDePedido.add({
			id: `linea-${id}`,
			pedidoId: id,
			tipo: 'receta',
			refId: 'galletas',
			nombre: 'Galletas',
			cantidad: 2,
			precioUnitarioCentavos: 10000,
			costoUnitarioCc: 800000,
			creadoEn: 11
		});
		await registrarPago(base, id, { montoCentavos: 5000, fecha: 20 });

		const [listado] = await listarPedidos(base);
		expect(listado.totalCentavos).toBe(24000);
		expect(listado.saldoCentavos).toBe(9000);
		const entregaEn = new Date(2026, 11, 20, 12).getTime();
		await marcarEntregado(base, id, entregaEn, true);
		const pagos = (await obtenerPedido(base, id))!.pagos;
		expect(pagos).toHaveLength(3);
		expect(pagos[2]).toMatchObject({ montoCentavos: 9000, fecha: entregaEn });
		expect((await listarPedidos(base))[0].saldoCentavos).toBe(0);
		expect((await resumenDeVentasActual(base, new Date(entregaEn))).mes).toMatchObject({
			cobradoCentavos: 20000,
			gananciaCc: 400000
		});
	});

	it('quitar un pago de un pedido cobrado lo devuelve a Por cobrar', async () => {
		const base = baseNueva();
		const id = await pedidoConTotal(base, 0);
		await marcarEntregado(base, id, 77);
		await registrarPago(base, id, { montoCentavos: 85200, fecha: 77 });
		expect((await listarPedidos(base))[0].saldoCentavos).toBe(0);
		expect(await pedidosPorCobrar(await listarPedidos(base))).toEqual([]);

		const [pago] = (await obtenerPedido(base, id))!.pagos;
		await quitarPago(base, id, pago.id);

		expect((await listarPedidos(base))[0].saldoCentavos).toBe(85200);
		expect((await pedidosPorCobrar(await listarPedidos(base))).map((pedido) => pedido.id)).toEqual([
			id
		]);
	});
});
