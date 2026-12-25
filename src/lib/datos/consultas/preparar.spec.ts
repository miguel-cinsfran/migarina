import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import {
	agregarLineaDePedido,
	crearMercancia,
	crearPedido,
	crearReceta,
	marcarEntregado,
	registrarCompra
} from '$lib/datos/consultas';
import { BaseDeDatos } from '../db';
import { prepararPedidosPendientes } from './preparar';

const HOY = new Date(2026, 8, 10, 12).getTime();
let numero = 0;
const bases: BaseDeDatos[] = [];

function baseNueva(): BaseDeDatos {
	const base = new BaseDeDatos(`prueba-preparar-${numero++}`);
	bases.push(base);
	return base;
}

afterEach(async () => {
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

describe('qué preparar desde la base', () => {
	it('junta pedidos pendientes por día con recetas, mercancías y tandas', async () => {
		const base = baseNueva();
		const galletas = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		const tuppers = await crearMercancia(base, 'Tuppers', null);
		await registrarCompra(base, tuppers, 10, 2000, [], 10);
		const manana1 = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '2026-09-11',
			adelantoCentavos: 0,
			notas: ''
		});
		const manana2 = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '2026-09-11',
			adelantoCentavos: 0,
			notas: ''
		});
		const entregado = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '2026-09-11',
			adelantoCentavos: 0,
			notas: ''
		});
		await agregarLineaDePedido(base, manana1, {
			tipo: 'receta',
			refId: galletas,
			cantidad: 10,
			precioUnitarioCentavos: 1000
		});
		await agregarLineaDePedido(base, manana2, {
			tipo: 'receta',
			refId: galletas,
			cantidad: 14,
			precioUnitarioCentavos: 1000
		});
		await agregarLineaDePedido(base, manana1, { tipo: 'mercancia', refId: tuppers, cantidad: 2 });
		await agregarLineaDePedido(base, entregado, {
			tipo: 'receta',
			refId: galletas,
			cantidad: 50,
			precioUnitarioCentavos: 1000
		});
		await marcarEntregado(base, entregado, HOY);

		expect(await prepararPedidosPendientes(base, HOY)).toEqual([
			{
				dia: '2026-09-11',
				productos: [
					{
						tipo: 'receta',
						refId: galletas,
						nombre: 'Galletas',
						cantidad: 24,
						piezasPorTanda: 12,
						tandas: 2
					},
					{ tipo: 'mercancia', refId: tuppers, nombre: 'Tuppers', cantidad: 2 }
				]
			}
		]);
	});

	it('muestra una receta borrada como mercancía sin abrir nada', async () => {
		const base = baseNueva();
		const pedido = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		await base.lineasDePedido.add({
			id: 'linea-borrada',
			pedidoId: pedido,
			tipo: 'receta',
			refId: 'receta-borrada',
			nombre: 'Galletas viejas',
			cantidad: 3,
			precioUnitarioCentavos: 1000,
			costoUnitarioCc: null,
			creadoEn: HOY
		});

		expect(await prepararPedidosPendientes(base, HOY)).toEqual([
			{
				dia: '',
				productos: [
					{ tipo: 'mercancia', refId: 'receta-borrada', nombre: 'Galletas viejas', cantidad: 3 }
				]
			}
		]);
	});
});
