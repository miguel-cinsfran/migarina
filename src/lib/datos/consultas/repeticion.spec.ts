import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	agregarLinea,
	agregarLineaDePedido,
	anotarPrecio,
	crearCliente,
	crearIngrediente,
	crearPedido,
	crearReceta,
	costoDeReceta,
	eliminarPedido,
	eliminarReceta,
	entregarPedido,
	listarPedidos,
	obtenerPedido,
	volverAPendiente
} from '$lib/datos/consultas';
import { BaseDeDatos } from '../db';

let numero = 0;
const bases: BaseDeDatos[] = [];

function baseNueva(): BaseDeDatos {
	const base = new BaseDeDatos(`prueba-repeticion-${numero++}`);
	bases.push(base);
	return base;
}

async function sembrarProducto(
	base: BaseDeDatos,
	nombre: string,
	precioIngrediente = 10000
): Promise<string> {
	const ingrediente = await crearIngrediente(base, {
		nombre: `Harina de ${nombre}`,
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: precioIngrediente
	});
	const receta = await crearReceta(base, {
		nombre,
		piezas: 10,
		recargoPorciento: null,
		preparacion: ''
	});
	await agregarLinea(base, receta, ingrediente, 1000, 'g');
	return receta;
}

async function sembrarPedido(
	base: BaseDeDatos,
	opciones: {
		repiteCada?: 1 | 2;
		fechaEntrega?: string;
		horaEntrega?: string;
		adelantoCentavos?: number;
	} = {}
): Promise<{ id: string; clienteId: string; receta: string; ingrediente: string }> {
	const clienteId = await crearCliente(base, { nombre: 'Alba', telefono: '' });
	const receta = await sembrarProducto(base, 'Galletas');
	const ingrediente = (await base.lineasDeReceta.toArray())[0].ingredienteId;
	const id = await crearPedido(base, {
		clienteId,
		fechaEntrega: opciones.fechaEntrega ?? '2026-12-25',
		horaEntrega: opciones.horaEntrega ?? '15:30',
		lugarEntrega: 'Mercado Central',
		envioCentavos: 4000,
		adelantoCentavos: opciones.adelantoCentavos ?? 0,
		notas: 'Sin azúcar',
		...(opciones.repiteCada === undefined ? {} : { repiteCada: opciones.repiteCada })
	});
	await agregarLineaDePedido(base, id, {
		tipo: 'receta',
		refId: receta,
		cantidad: 2,
		precioUnitarioCentavos: 999
	});
	return { id, clienteId, receta, ingrediente };
}

afterEach(async () => {
	vi.restoreAllMocks();
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

describe('entregarPedido', () => {
	it.each([
		[1, '2027-01-01'],
		[2, '2027-01-08']
	] as const)(
		'cada %i semana(s) crea el siguiente pendiente para %s con los datos de hoy y sin pagos',
		async (cada, fechaEsperada) => {
			const base = baseNueva();
			const { id, clienteId, receta } = await sembrarPedido(base, {
				repiteCada: cada,
				adelantoCentavos: 500
			});
			await anotarPrecio(base, (await base.lineasDeReceta.toArray())[0].ingredienteId, 20000, 1000);
			const precioHoy = (await costoDeReceta(base, receta)).precioPiezaCentavos;
			const fecha = new Date(2026, 11, 25, 12).getTime();

			const resultado = await entregarPedido(base, id, fecha, true);

			expect(resultado.siguiente).toEqual({
				id: expect.any(String),
				fechaEntrega: fechaEsperada,
				omitidas: []
			});
			const entregado = await obtenerPedido(base, id);
			expect(entregado).toMatchObject({
				estado: 'entregado',
				siguienteId: resultado.siguiente!.id
			});
			const siguiente = await obtenerPedido(base, resultado.siguiente!.id);
			expect(siguiente).toMatchObject({
				clienteId,
				fechaEntrega: fechaEsperada,
				horaEntrega: '15:30',
				lugarEntrega: 'Mercado Central',
				envioCentavos: 4000,
				notas: 'Sin azúcar',
				estado: 'pendiente',
				pagos: [],
				entregadoEn: null,
				repiteCada: cada
			});
			expect(siguiente?.siguienteId).toBeUndefined();
			const lineasSiguiente = await base.lineasDePedido
				.where('pedidoId')
				.equals(resultado.siguiente!.id)
				.toArray();
			expect(lineasSiguiente).toMatchObject([
				{ nombre: 'Galletas', cantidad: 2, precioUnitarioCentavos: expect.any(Number) }
			]);
			expect(lineasSiguiente[0].precioUnitarioCentavos).toBe(precioHoy);
			expect(precioHoy).not.toBe(999);
			expect((await base.lineasDePedido.where('pedidoId').equals(id).toArray())[0]).toMatchObject({
				precioUnitarioCentavos: 999
			});
			expect(entregado?.pagos.length).toBe(2);
		}
	);

	it('al volver a pendiente y entregar otra vez no crea otro siguiente', async () => {
		const base = baseNueva();
		const { id } = await sembrarPedido(base, { repiteCada: 1 });
		const fecha = new Date(2026, 11, 25, 12).getTime();

		const primero = await entregarPedido(base, id, fecha);
		await volverAPendiente(base, id);
		const segundo = await entregarPedido(base, id, fecha);

		expect(primero.siguiente).not.toBeNull();
		expect(segundo.siguiente).toBeNull();
		expect((await obtenerPedido(base, id))?.siguienteId).toBe(primero.siguiente!.id);
		expect(await base.pedidos.count()).toBe(2);
	});

	it('borrado el siguiente tampoco nace otro al entregar de nuevo', async () => {
		const base = baseNueva();
		const { id } = await sembrarPedido(base, { repiteCada: 1 });
		const fecha = new Date(2026, 11, 25, 12).getTime();

		const primero = await entregarPedido(base, id, fecha);
		await eliminarPedido(base, primero.siguiente!.id);
		await volverAPendiente(base, id);

		expect((await entregarPedido(base, id, fecha)).siguiente).toBeNull();
		expect(await base.pedidos.count()).toBe(1);
		expect((await obtenerPedido(base, id))?.siguienteId).toBe(primero.siguiente!.id);
	});

	it('un pedido que no se repite se entrega sin crear siguiente', async () => {
		const base = baseNueva();
		const { id } = await sembrarPedido(base);
		const fecha = new Date(2026, 11, 25, 12).getTime();

		expect(await entregarPedido(base, id, fecha, true)).toEqual({ siguiente: null });
		expect(await obtenerPedido(base, id)).toMatchObject({
			estado: 'entregado',
			entregadoEn: fecha
		});
		expect(await listarPedidos(base)).toHaveLength(1);
	});

	it('devuelve los productos omitidos y los deja fuera del siguiente', async () => {
		const base = baseNueva();
		const { id } = await sembrarPedido(base, { repiteCada: 1 });
		const pan = await sembrarProducto(base, 'Pan');
		await agregarLineaDePedido(base, id, { tipo: 'receta', refId: pan, cantidad: 1 });
		await eliminarReceta(base, pan);
		const fecha = new Date(2026, 11, 25, 12).getTime();

		const resultado = await entregarPedido(base, id, fecha);

		expect(resultado.siguiente?.omitidas).toEqual(['Pan']);
		const lineas = await base.lineasDePedido
			.where('pedidoId')
			.equals(resultado.siguiente!.id)
			.toArray();
		expect(lineas.map((linea) => linea.nombre)).toEqual(['Galletas']);
	});

	it('si falla la copia, el pedido no queda entregado', async () => {
		const base = baseNueva();
		const { id } = await sembrarPedido(base, { repiteCada: 1 });
		const fecha = new Date(2026, 11, 25, 12).getTime();
		const real = base.lineasDePedido.where.bind(base.lineasDePedido);
		vi.spyOn(base.lineasDePedido, 'where')
			.mockImplementationOnce(real)
			.mockImplementationOnce(() => {
				throw new Error('Fallo inesperado');
			});

		await expect(entregarPedido(base, id, fecha)).rejects.toThrow('Fallo inesperado');
		expect(await obtenerPedido(base, id)).toMatchObject({
			estado: 'pendiente',
			entregadoEn: null
		});
		expect((await obtenerPedido(base, id))?.siguienteId).toBeUndefined();
		expect(await base.pedidos.count()).toBe(1);
	});
});
