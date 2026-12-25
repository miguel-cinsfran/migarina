import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	cambiarCompra,
	crearMercanciaConCompra,
	listarComprasDeMercancia,
	listarMercanciasConCosto
} from '$lib/datos/consultas';
import { BaseDeDatos } from '../db';

let numero = 0;
const bases: BaseDeDatos[] = [];

function baseNueva(): BaseDeDatos {
	const base = new BaseDeDatos(`prueba-corregir-compras-${numero++}`);
	bases.push(base);
	return base;
}

const fecha = new Date(2026, 4, 3, 12, 0, 0).getTime();

afterEach(async () => {
	vi.restoreAllMocks();
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

describe('corregirCompras', () => {
	it('cambiarCompra conserva el id y la fecha, reemplaza los gastos y recalcula el precio de venta', async () => {
		const base = baseNueva();
		const id = await crearMercanciaConCompra(
			base,
			{
				nombre: 'Tuppers',
				recargoPorciento: null,
				cantidad: 10,
				precioUnitarioCentavos: 1500,
				gastos: [{ concepto: 'Pasaje', montoCentavos: 2000 }]
			},
			fecha
		);
		const [antes] = await listarComprasDeMercancia(base, id);
		const precioAntes = (await listarMercanciasConCosto(base))[0].precioVentaCentavos;

		await cambiarCompra(base, antes.id, {
			cantidad: 20,
			precioUnitarioCentavos: 1000,
			gastos: [{ concepto: 'Gasolina', montoCentavos: 1000 }]
		});

		const [despues] = await listarComprasDeMercancia(base, id);
		expect(despues.id).toBe(antes.id);
		expect(despues.fecha).toBe(fecha);
		expect(despues.cantidad).toBe(20);
		expect(despues.precioUnitarioCentavos).toBe(1000);
		expect(despues.gastos).toEqual([{ concepto: 'Gasolina', montoCentavos: 1000 }]);
		expect(despues.costoUnitarioCc).toBe(105000);
		const precioDespues = (await listarMercanciasConCosto(base))[0].precioVentaCentavos;
		expect(precioDespues).not.toBe(precioAntes);
		expect(precioDespues).toBe(1600);
	});

	it('crearMercanciaConCompra guarda la mercancía y su primera compra en una transacción', async () => {
		const base = baseNueva();
		const id = await crearMercanciaConCompra(
			base,
			{
				nombre: 'Tuppers',
				recargoPorciento: null,
				cantidad: 10,
				precioUnitarioCentavos: 1500,
				gastos: [{ concepto: 'Pasaje', montoCentavos: 2000 }]
			},
			fecha
		);

		expect(await listarMercanciasConCosto(base)).toHaveLength(1);
		const compras = await listarComprasDeMercancia(base, id);
		expect(compras).toHaveLength(1);
		expect(compras[0].fecha).toBe(fecha);
		expect(compras[0].gastos).toEqual([{ concepto: 'Pasaje', montoCentavos: 2000 }]);
	});

	it('una compra que no se puede guardar no deja la mercancía creada', async () => {
		const base = baseNueva();
		vi.spyOn(base.compras, 'add').mockRejectedValue(new Error('No se pudo guardar'));

		await expect(
			crearMercanciaConCompra(base, {
				nombre: 'Tuppers',
				recargoPorciento: null,
				cantidad: 10,
				precioUnitarioCentavos: 1500,
				gastos: []
			})
		).rejects.toThrow('No se pudo guardar');

		expect(await base.mercancias.count()).toBe(0);
		expect(await base.compras.count()).toBe(0);
		expect(await base.gastosDeCompra.count()).toBe(0);
	});

	it('un nombre repetido no deja una compra huérfana', async () => {
		const base = baseNueva();
		const datos = {
			nombre: 'Tuppers',
			recargoPorciento: null,
			cantidad: 10,
			precioUnitarioCentavos: 1500,
			gastos: []
		};
		await crearMercanciaConCompra(base, datos);

		await expect(crearMercanciaConCompra(base, datos)).rejects.toThrow();
		expect(await base.mercancias.count()).toBe(1);
		expect(await base.compras.count()).toBe(1);
	});
});
