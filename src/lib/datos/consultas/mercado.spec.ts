import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import {
	agregarLinea,
	agregarLineaDePedido,
	agregarPresentacion,
	crearIngrediente,
	crearMercancia,
	crearPedido,
	crearReceta,
	guardarAjustes,
	listaDelMercado,
	marcarEntregado,
	mercanciasDePedidosPendientes,
	registrarCompra,
	tandasDePedidosPendientes
} from '$lib/datos/consultas';
import { BaseDeDatos } from '../db';

let numero = 0;
const bases: BaseDeDatos[] = [];

function baseNueva(): BaseDeDatos {
	const base = new BaseDeDatos(`prueba-mercado-${numero++}`);
	bases.push(base);
	return base;
}

afterEach(async () => {
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

describe('tandas pendientes con presentaciones', () => {
	it('cuenta las piezas de las presentaciones: 2 docenas y 3 piezas sueltas son 27', async () => {
		const base = baseNueva();
		const harina = await crearIngrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const galletas = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, galletas, harina, 500, 'g');
		const idDocena = await agregarPresentacion(base, galletas, 'Docena', 12, 38000);
		const pedido = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		await agregarLineaDePedido(base, pedido, {
			tipo: 'receta',
			refId: galletas,
			cantidad: 2,
			presentacion: { id: idDocena, nombre: 'Docena', piezas: 12 }
		});
		await agregarLineaDePedido(base, pedido, { tipo: 'receta', refId: galletas, cantidad: 3 });

		expect(await tandasDePedidosPendientes(base)).toEqual([
			{
				recetaId: galletas,
				nombre: 'Galletas',
				piezas: 27,
				piezasPorTanda: 12,
				tandas: 2.5
			}
		]);
	});
});

describe('mercancías de los pedidos pendientes', () => {
	it('suma la misma mercancía entre pedidos pendientes y ordena por nombre', async () => {
		const base = baseNueva();
		const tuppers = await crearMercancia(base, 'Tuppers', null);
		await registrarCompra(base, tuppers, 10, 2000, [], 10);
		const bolsas = await crearMercancia(base, 'Bolsas', null);
		await registrarCompra(base, bolsas, 10, 1000, [], 10);
		const uno = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		const dos = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		await agregarLineaDePedido(base, uno, {
			tipo: 'mercancia',
			refId: tuppers,
			cantidad: 2
		});
		await agregarLineaDePedido(base, uno, { tipo: 'mercancia', refId: bolsas, cantidad: 4 });
		await agregarLineaDePedido(base, dos, {
			tipo: 'mercancia',
			refId: tuppers,
			cantidad: 1
		});

		expect(await mercanciasDePedidosPendientes(base)).toEqual([
			{ refId: bolsas, nombre: 'Bolsas', cantidad: 4 },
			{ refId: tuppers, nombre: 'Tuppers', cantidad: 3 }
		]);
	});

	it('no cuenta las mercancías de un pedido entregado', async () => {
		const base = baseNueva();
		const tuppers = await crearMercancia(base, 'Tuppers', null);
		await registrarCompra(base, tuppers, 10, 2000, [], 10);
		const pendiente = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		const entregado = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		await agregarLineaDePedido(base, pendiente, {
			tipo: 'mercancia',
			refId: tuppers,
			cantidad: 2
		});
		await agregarLineaDePedido(base, entregado, {
			tipo: 'mercancia',
			refId: tuppers,
			cantidad: 5
		});
		await marcarEntregado(base, entregado, 10);

		expect(await mercanciasDePedidosPendientes(base)).toEqual([
			{ refId: tuppers, nombre: 'Tuppers', cantidad: 2 }
		]);
		expect(await mercanciasDePedidosPendientes(baseNueva())).toEqual([]);
	});
});

describe('lista del mercado con medidas de cocina', () => {
	it('junta tazas y gramos con las medidas de los ajustes', async () => {
		const base = baseNueva();
		await base.open();
		await base.ingredientes.add({
			id: 'harina',
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000,
			gramosPorTaza: 120,
			creadoEn: 1
		});
		const receta = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, receta, 'harina', 300, 'g');
		await agregarLinea(base, receta, 'harina', 2.5, 'taza');
		await guardarAjustes(base, {
			medidas: { tazaMl: 250, cucharadaMl: 15, cucharaditaMl: 5, uso: 'ambas' }
		});

		expect(await listaDelMercado(base, [{ recetaId: receta, tandas: 1 }])).toEqual({
			items: [
				{
					ingredienteId: 'harina',
					nombre: 'Harina',
					familia: 'peso',
					cantidad: 600,
					costoCc: 3000000
				}
			],
			totalCc: 3000000,
			faltantes: []
		});
	});
});

describe('lista del mercado con recetas dentro de recetas', () => {
	it('compra los ingredientes de adentro en la proporción usada y junta los iguales', async () => {
		const base = baseNueva();
		await base.open();
		await base.ingredientes.bulkAdd([
			{
				id: 'mantequilla',
				nombre: 'Mantequilla',
				familia: 'peso',
				cantidadBase: 1000,
				precioCentavos: 100000,
				creadoEn: 1
			},
			{
				id: 'azucar',
				nombre: 'Azúcar',
				familia: 'peso',
				cantidadBase: 1000,
				precioCentavos: 100000,
				creadoEn: 2
			}
		]);
		const betun = await crearReceta(base, {
			nombre: 'Betún',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 1200, unidad: 'g' }
		});
		await agregarLinea(base, betun, 'mantequilla', 200, 'g');
		await agregarLinea(base, betun, 'azucar', 400, 'g');
		const pastel = await crearReceta(base, {
			nombre: 'Pastel',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, pastel, 'mantequilla', 300, 'g');
		await agregarLinea(base, pastel, betun, 300, 'g', undefined, undefined, true);

		expect(await listaDelMercado(base, [{ recetaId: pastel, tandas: 2 }])).toEqual({
			items: [
				{
					ingredienteId: 'azucar',
					nombre: 'Azúcar',
					familia: 'peso',
					cantidad: 200,
					costoCc: 2000000
				},
				{
					ingredienteId: 'mantequilla',
					nombre: 'Mantequilla',
					familia: 'peso',
					cantidad: 700,
					costoCc: 7000000
				}
			],
			totalCc: 9000000,
			faltantes: []
		});
	});

	it('compra el betún dos veces cuando llega directo y también por el relleno', async () => {
		const base = baseNueva();
		await base.open();
		await base.ingredientes.add({
			id: 'mantequilla',
			nombre: 'Mantequilla',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 10000,
			creadoEn: 1
		});
		const betun = await crearReceta(base, {
			nombre: 'Betún',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 1200, unidad: 'g' }
		});
		await agregarLinea(base, betun, 'mantequilla', 200, 'g');
		const relleno = await crearReceta(base, {
			nombre: 'Relleno',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 500, unidad: 'g' }
		});
		await agregarLinea(base, relleno, betun, 600, 'g', undefined, undefined, true);
		const pastel = await crearReceta(base, {
			nombre: 'Pastel',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, pastel, betun, 300, 'g', undefined, undefined, true);
		await agregarLinea(base, pastel, relleno, 250, 'g', undefined, undefined, true);

		expect(await listaDelMercado(base, [{ recetaId: pastel, tandas: 1 }])).toEqual({
			items: [
				{
					ingredienteId: 'mantequilla',
					nombre: 'Mantequilla',
					familia: 'peso',
					cantidad: 100,
					costoCc: 100000
				}
			],
			totalCc: 100000,
			faltantes: []
		});
	});

	it('usa la taza configurada en los ajustes para bajar a una receta que rinde mililitros', async () => {
		const base = baseNueva();
		await base.open();
		await base.ingredientes.add({
			id: 'harina',
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 10000,
			creadoEn: 1
		});
		const jarabe = await crearReceta(base, {
			nombre: 'Jarabe',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 1000, unidad: 'ml' }
		});
		await agregarLinea(base, jarabe, 'harina', 100, 'g');
		const pastel = await crearReceta(base, {
			nombre: 'Pastel',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, pastel, jarabe, 1, 'taza', undefined, undefined, true);
		await guardarAjustes(base, {
			medidas: { tazaMl: 200, cucharadaMl: 15, cucharaditaMl: 5, uso: 'ambas' }
		});

		expect(await listaDelMercado(base, [{ recetaId: pastel, tandas: 1 }])).toEqual({
			items: [
				{
					ingredienteId: 'harina',
					nombre: 'Harina',
					familia: 'peso',
					cantidad: 20,
					costoCc: 20000
				}
			],
			totalCc: 20000,
			faltantes: []
		});
	});
});
