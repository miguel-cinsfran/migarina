import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	agregarLinea,
	anotarPrecio,
	crearIngrediente,
	crearReceta,
	corregirPrecio,
	historialDePrecios,
	listarIngredientes,
	quitarPrecio,
	recetasConCantidadDeIngrediente
} from '$lib/datos/consultas';
import { BaseDeDatos } from '../db';

let numero = 0;
const bases: BaseDeDatos[] = [];

function baseNueva(): BaseDeDatos {
	const base = new BaseDeDatos(`prueba-corregir-precios-${numero++}`);
	bases.push(base);
	return base;
}

async function sembrarHistorial(base: BaseDeDatos) {
	const id = await crearIngrediente(base, {
		nombre: 'Harina',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 2000,
		creadoEn: new Date(2026, 2, 1, 12, 0, 0).getTime()
	});
	await anotarPrecio(base, id, 2500, 1000, new Date(2026, 3, 3, 12, 0, 0).getTime());
	await anotarPrecio(base, id, 3000, 500, new Date(2026, 4, 3, 12, 0, 0).getTime());
	return id;
}

afterEach(async () => {
	vi.restoreAllMocks();
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

describe('corregirPrecios', () => {
	it('corregir un precio viejo conserva su fecha y no cambia el precio actual', async () => {
		const base = baseNueva();
		const id = await sembrarHistorial(base);
		const historial = await historialDePrecios(base, id);
		const viejo = historial[historial.length - 1];

		await corregirPrecio(base, viejo.id, 2200, 2000);

		const despues = await historialDePrecios(base, id);
		const corregido = despues.find((cambio) => cambio.id === viejo.id)!;
		expect(corregido.fecha).toBe(viejo.fecha);
		expect(corregido.precioCentavos).toBe(2200);
		expect(corregido.cantidadBase).toBe(2000);
		const ingrediente = (await listarIngredientes(base))[0];
		expect(ingrediente.precioCentavos).toBe(3000);
		expect(ingrediente.cantidadBase).toBe(500);
	});

	it('corregir el precio más reciente actualiza al ingrediente en la misma transacción', async () => {
		const base = baseNueva();
		const id = await sembrarHistorial(base);
		const reciente = (await historialDePrecios(base, id))[0];

		await corregirPrecio(base, reciente.id, 3500, 1000);

		const ingrediente = (await listarIngredientes(base))[0];
		expect(ingrediente.precioCentavos).toBe(3500);
		expect(ingrediente.cantidadBase).toBe(1000);
		expect((await historialDePrecios(base, id))[0].fecha).toBe(reciente.fecha);
	});

	it('quitar el precio más reciente deja al ingrediente con el anterior', async () => {
		const base = baseNueva();
		const id = await sembrarHistorial(base);
		const reciente = (await historialDePrecios(base, id))[0];

		await quitarPrecio(base, reciente.id);

		const ingrediente = (await listarIngredientes(base))[0];
		expect(ingrediente.precioCentavos).toBe(2500);
		expect(ingrediente.cantidadBase).toBe(1000);
		expect((await historialDePrecios(base, id)).map((cambio) => cambio.fecha)).toEqual([
			new Date(2026, 3, 3, 12, 0, 0).getTime(),
			new Date(2026, 2, 1, 12, 0, 0).getTime()
		]);
	});

	it('quitar un precio viejo no cambia el precio actual ni las fechas restantes', async () => {
		const base = baseNueva();
		const id = await sembrarHistorial(base);
		const historial = await historialDePrecios(base, id);

		await quitarPrecio(base, historial[2].id);

		const ingrediente = (await listarIngredientes(base))[0];
		expect(ingrediente.precioCentavos).toBe(3000);
		expect(ingrediente.cantidadBase).toBe(500);
		expect((await historialDePrecios(base, id)).map((cambio) => cambio.fecha)).toEqual([
			historial[0].fecha,
			historial[1].fecha
		]);
	});

	it('no se puede quitar el único precio que queda', async () => {
		const base = baseNueva();
		const id = await crearIngrediente(base, {
			nombre: 'Sal',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 1500,
			creadoEn: new Date(2026, 4, 1, 12, 0, 0).getTime()
		});
		const [unico] = await historialDePrecios(base, id);

		await expect(quitarPrecio(base, unico.id)).rejects.toThrow();
		expect(await historialDePrecios(base, id)).toHaveLength(1);
		expect((await listarIngredientes(base))[0].precioCentavos).toBe(1500);
	});
});

describe('recetasConCantidadDeIngrediente', () => {
	it('devuelve las recetas que llevan el ingrediente con su cantidad y unidad', async () => {
		const base = baseNueva();
		const harina = await crearIngrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 2000
		});
		const galletas = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		const tarta = await crearReceta(base, {
			nombre: 'Tarta',
			piezas: 8,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, galletas, harina, 600, 'g');
		await agregarLinea(base, tarta, harina, 1, 'kg');

		expect(await recetasConCantidadDeIngrediente(base, harina)).toEqual([
			{
				recetaId: galletas,
				nombre: 'Galletas',
				cantidades: [{ cantidad: 600, unidad: 'g' }]
			},
			{ recetaId: tarta, nombre: 'Tarta', cantidades: [{ cantidad: 1, unidad: 'kg' }] }
		]);
	});

	it('devuelve una sola fila por receta aunque lleve el ingrediente en dos líneas', async () => {
		const base = baseNueva();
		const harina = await crearIngrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 2000
		});
		const galletas = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, galletas, harina, 600, 'g');
		await agregarLinea(base, galletas, harina, 1, 'kg');

		expect(await recetasConCantidadDeIngrediente(base, harina)).toEqual([
			{
				recetaId: galletas,
				nombre: 'Galletas',
				cantidades: [
					{ cantidad: 600, unidad: 'g' },
					{ cantidad: 1, unidad: 'kg' }
				]
			}
		]);
	});
});
