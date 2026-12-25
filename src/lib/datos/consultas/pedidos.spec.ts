import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	actualizarPedido,
	agregarLineaDePedido,
	crearMercancia,
	crearPedido,
	leerEstadoDeMascota,
	listarPedidos,
	marcarEntregado,
	registrarCompra
} from '$lib/datos/consultas';
import { BaseDeDatos } from '../db';

let numero = 0;
const bases: BaseDeDatos[] = [];

function baseNueva(): BaseDeDatos {
	const base = new BaseDeDatos(`prueba-mascota-${numero++}`);
	bases.push(base);
	return base;
}

afterEach(async () => {
	vi.restoreAllMocks();
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

describe('leerEstadoDeMascota', () => {
	it('saca del estado los pendientes y lo que queda por cobrar de los entregados', async () => {
		const base = baseNueva();
		const ahora = new Date(2026, 11, 20, 12, 0, 0).getTime();
		const platos = await crearMercancia(base, 'Platos', 50);
		await registrarCompra(base, platos, 10, 1500, [], ahora);

		const paraHoy = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '2026-12-20',
			adelantoCentavos: 0,
			notas: ''
		});
		await agregarLineaDePedido(base, paraHoy, {
			tipo: 'mercancia',
			refId: platos,
			cantidad: 2,
			precioUnitarioCentavos: 1500
		});

		const porCobrar = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '2026-12-19',
			adelantoCentavos: 500,
			notas: ''
		});
		await agregarLineaDePedido(base, porCobrar, {
			tipo: 'mercancia',
			refId: platos,
			cantidad: 2,
			precioUnitarioCentavos: 1500
		});
		await marcarEntregado(base, porCobrar, ahora);

		const cobrado = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '2026-12-18',
			adelantoCentavos: 0,
			notas: ''
		});
		await agregarLineaDePedido(base, cobrado, {
			tipo: 'mercancia',
			refId: platos,
			cantidad: 1,
			precioUnitarioCentavos: 1500
		});
		await marcarEntregado(base, cobrado, ahora, true);

		expect(await leerEstadoDeMascota(base, ahora)).toEqual({
			pendientes: 1,
			pasados: 0,
			paraHoy: 1,
			sinFecha: 0,
			proximoDias: 0,
			porCobrarCantidad: 1,
			porCobrarCentavos: 2500
		});
	});

	it('ordena dentro de un mismo día por hora y deja al final los que no tienen', async () => {
		const base = baseNueva();
		const comun = {
			clienteId: null,
			fechaEntrega: '2026-12-26',
			lugarEntrega: '',
			envioCentavos: 0,
			pagos: [],
			notas: '',
			estado: 'pendiente' as const,
			creadoEn: 1,
			entregadoEn: null
		};
		await base.pedidos.bulkAdd([
			{ ...comun, id: 'a-tarde', horaEntrega: '15:30' },
			{ ...comun, id: 'b-sin-hora', horaEntrega: '' },
			{ ...comun, id: 'c-temprano', horaEntrega: '09:00' }
		]);

		const lista = await listarPedidos(base);
		expect(lista.map((pedido) => pedido.id)).toEqual(['c-temprano', 'a-tarde', 'b-sin-hora']);
	});

	it('valida el formato de la hora y la deja vacía si se quita la fecha', async () => {
		const base = baseNueva();
		await expect(
			crearPedido(base, {
				clienteId: null,
				fechaEntrega: '2026-12-26',
				horaEntrega: '3:30 pm',
				adelantoCentavos: 0,
				notas: ''
			})
		).rejects.toThrow('La hora de entrega debe ser HH:MM o estar vacía');
		const id = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '2026-12-26',
			horaEntrega: '15:30',
			adelantoCentavos: 0,
			notas: ''
		});
		expect((await listarPedidos(base))[0].horaEntrega).toBe('15:30');
		await base.pedidos.update(id, { fechaEntrega: '', horaEntrega: '' });
		expect((await listarPedidos(base))[0].horaEntrega).toBe('');
	});

	it('devuelve el estado inicial con la base vacía', async () => {
		expect(await leerEstadoDeMascota(baseNueva(), 0)).toEqual({
			pendientes: 0,
			pasados: 0,
			paraHoy: 0,
			sinFecha: 0,
			proximoDias: null,
			porCobrarCantidad: 0,
			porCobrarCentavos: 0
		});
	});
});

describe('repetición en los datos del pedido', () => {
	it('guarda repiteCada al crear y editar, y lo quita al quitar la fecha', async () => {
		const base = baseNueva();
		const id = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '2026-12-25',
			repiteCada: 1,
			adelantoCentavos: 0,
			notas: ''
		});
		expect((await base.pedidos.get(id))?.repiteCada).toBe(1);

		await actualizarPedido(base, id, {
			clienteId: null,
			fechaEntrega: '2026-12-25',
			repiteCada: 2,
			notas: ''
		});
		expect((await base.pedidos.get(id))?.repiteCada).toBe(2);

		await actualizarPedido(base, id, {
			clienteId: null,
			fechaEntrega: '',
			notas: ''
		});
		expect((await base.pedidos.get(id))?.repiteCada).toBeUndefined();
	});

	it('no guarda repiteCada al crear sin fecha', async () => {
		const base = baseNueva();
		const id = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '',
			repiteCada: 1,
			adelantoCentavos: 0,
			notas: ''
		});
		expect((await base.pedidos.get(id))?.repiteCada).toBeUndefined();
	});
});
