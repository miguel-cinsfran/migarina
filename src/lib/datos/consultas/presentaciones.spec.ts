import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { aCc, aCentavos } from '$lib/dominio/dinero';
import { gananciaDePresentacionCc, nombreDeLinea } from '$lib/dominio/presentaciones';
import {
	actualizarReceta,
	agregarLinea,
	agregarLineaDePedido,
	agregarPresentacion,
	cambiarPresentacion,
	costoDeReceta,
	crearIngrediente,
	crearPedido,
	crearReceta,
	duplicarReceta,
	listarLineasDePedido,
	obtenerReceta,
	quitarPresentacion,
	registrarVenta,
	repetirPedido
} from '$lib/datos/consultas';
import { NombreRepetido } from './comun';
import { BaseDeDatos } from '../db';

let numero = 0;
const bases: BaseDeDatos[] = [];

function baseNueva(): BaseDeDatos {
	const base = new BaseDeDatos(`prueba-presentaciones-${numero++}`);
	bases.push(base);
	return base;
}

async function galletasConDocena(base: BaseDeDatos): Promise<{
	receta: string;
	docena: string;
	porPiezaCc: number;
}> {
	const harina = await crearIngrediente(base, {
		nombre: 'Harina',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 23605
	});
	const receta = await crearReceta(base, {
		nombre: 'Galletas',
		piezas: 12,
		recargoPorciento: null,
		preparacion: ''
	});
	await agregarLinea(base, receta, harina, 1000, 'g');
	const docena = await agregarPresentacion(base, receta, 'Docena', 12, 38000);
	return { receta, docena, porPiezaCc: (await costoDeReceta(base, receta)).porPiezaCc! };
}

async function pedidoNuevo(base: BaseDeDatos): Promise<string> {
	return crearPedido(base, {
		clienteId: null,
		fechaEntrega: '',
		adelantoCentavos: 0,
		notas: ''
	});
}

afterEach(async () => {
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

describe('presentaciones de una receta', () => {
	it('agrega, corrige y quita presentaciones y calcula la ganancia sin redondear el costo', async () => {
		const base = baseNueva();
		const { receta, docena, porPiezaCc } = await galletasConDocena(base);
		expect((await obtenerReceta(base, receta))?.presentaciones).toEqual([
			{ id: docena, nombre: 'Docena', piezas: 12, precioCentavos: 38000 }
		]);

		await cambiarPresentacion(base, receta, docena, 'Docena grande', 12, 40000);
		expect((await obtenerReceta(base, receta))?.presentaciones).toEqual([
			{ id: docena, nombre: 'Docena grande', piezas: 12, precioCentavos: 40000 }
		]);

		const conCostoRedondeado = aCc(38000) - aCc(aCentavos(porPiezaCc)) * 12;
		expect(conCostoRedondeado).toBe(1439600);
		expect(gananciaDePresentacionCc(38000, porPiezaCc, 12)).toBe(1439504);

		await quitarPresentacion(base, receta, docena);
		expect((await obtenerReceta(base, receta))?.presentaciones).toEqual([]);
	});

	it('rechaza dos nombres iguales sin mirar mayúsculas ni tildes, y valores no positivos', async () => {
		const base = baseNueva();
		const { receta } = await galletasConDocena(base);

		await expect(agregarPresentacion(base, receta, 'DOCENA', 6, 20000)).rejects.toBeInstanceOf(
			NombreRepetido
		);
		await expect(agregarPresentacion(base, receta, 'docena', 6, 20000)).rejects.toBeInstanceOf(
			NombreRepetido
		);
		const caja = await agregarPresentacion(base, receta, 'Caja', 24, 72000);
		await expect(agregarPresentacion(base, receta, 'CÁJA', 24, 72000)).rejects.toBeInstanceOf(
			NombreRepetido
		);
		await expect(
			cambiarPresentacion(base, receta, caja, 'docena', 24, 72000)
		).rejects.toBeInstanceOf(NombreRepetido);
		await expect(
			cambiarPresentacion(base, receta, caja, 'Caja', 24, 72000)
		).resolves.toBeUndefined();
		await expect(agregarPresentacion(base, receta, 'Media', 0, 10000)).rejects.toThrow();
		await expect(agregarPresentacion(base, receta, 'Media', 6, 0)).rejects.toThrow();
		await expect(agregarPresentacion(base, receta, 'Media', 6.5, 10000)).rejects.toThrow();
		expect((await obtenerReceta(base, receta))?.presentaciones?.length).toBe(2);
	});

	it('conserva las presentaciones al editar el nombre de la receta y las copia al duplicarla', async () => {
		const base = baseNueva();
		const { receta, docena } = await galletasConDocena(base);

		await actualizarReceta(base, receta, {
			nombre: 'Galletas nuevas',
			piezas: 12,
			preparacion: ''
		});
		expect((await obtenerReceta(base, receta))?.presentaciones).toEqual([
			{ id: docena, nombre: 'Docena', piezas: 12, precioCentavos: 38000 }
		]);

		const copia = await duplicarReceta(base, receta, 'Galletas (copia)', 10);
		const presentaciones = (await obtenerReceta(base, copia))?.presentaciones ?? [];
		expect(presentaciones).toEqual([
			{ id: expect.any(String), nombre: 'Docena', piezas: 12, precioCentavos: 38000 }
		]);
		expect(presentaciones[0].id).not.toBe(docena);
	});
});

describe('líneas de pedido con presentación', () => {
	it('copia la presentación, el precio de una y el costo por sus piezas, y suma dos iguales', async () => {
		const base = baseNueva();
		const { receta, docena, porPiezaCc } = await galletasConDocena(base);
		const pedido = await pedidoNuevo(base);

		const primera = await agregarLineaDePedido(base, pedido, {
			tipo: 'receta',
			refId: receta,
			cantidad: 1,
			presentacion: { id: docena, nombre: 'Docena', piezas: 12 }
		});
		const segunda = await agregarLineaDePedido(base, pedido, {
			tipo: 'receta',
			refId: receta,
			cantidad: 1,
			presentacion: { id: docena, nombre: 'Docena', piezas: 12 }
		});

		expect(segunda).toEqual({ id: primera.id, sumada: true });
		expect(await listarLineasDePedido(base, pedido)).toMatchObject([
			{
				nombre: 'Galletas',
				cantidad: 2,
				precioUnitarioCentavos: 38000,
				costoUnitarioCc: porPiezaCc * 12,
				presentacion: { id: docena, nombre: 'Docena', piezas: 12 }
			}
		]);
		expect(nombreDeLinea((await listarLineasDePedido(base, pedido))[0])).toBe('Galletas, Docena');
	});

	it('no suma una docena con 12 piezas sueltas', async () => {
		const base = baseNueva();
		const { receta, docena, porPiezaCc } = await galletasConDocena(base);
		const pedido = await pedidoNuevo(base);

		await agregarLineaDePedido(base, pedido, {
			tipo: 'receta',
			refId: receta,
			cantidad: 1,
			presentacion: { id: docena, nombre: 'Docena', piezas: 12 }
		});
		await agregarLineaDePedido(base, pedido, { tipo: 'receta', refId: receta, cantidad: 12 });

		const lineas = await listarLineasDePedido(base, pedido);
		expect(lineas).toHaveLength(2);
		expect(lineas.map((linea) => [nombreDeLinea(linea), linea.cantidad])).toEqual([
			['Galletas, Docena', 1],
			['Galletas', 12]
		]);
		expect(lineas[1].costoUnitarioCc).toBe(porPiezaCc);
	});

	it('cambiar el precio de la docena no mueve el pedido anterior y repetirlo usa el nuevo', async () => {
		const base = baseNueva();
		const { receta, docena } = await galletasConDocena(base);
		const original = await pedidoNuevo(base);
		await agregarLineaDePedido(base, original, {
			tipo: 'receta',
			refId: receta,
			cantidad: 2,
			presentacion: { id: docena, nombre: 'Docena', piezas: 12 }
		});

		await cambiarPresentacion(base, receta, docena, 'Docena', 12, 42000);
		expect((await listarLineasDePedido(base, original))[0].precioUnitarioCentavos).toBe(38000);

		const { id, omitidas } = await repetirPedido(base, original);
		expect(omitidas).toEqual([]);
		expect((await listarLineasDePedido(base, id))[0]).toMatchObject({
			precioUnitarioCentavos: 42000,
			cantidad: 2,
			presentacion: { id: docena, nombre: 'Docena', piezas: 12 }
		});
	});

	it('omite y nombra la presentación borrada al repetir un pedido sin tocar el original', async () => {
		const base = baseNueva();
		const { receta, docena } = await galletasConDocena(base);
		const original = await pedidoNuevo(base);
		await agregarLineaDePedido(base, original, {
			tipo: 'receta',
			refId: receta,
			cantidad: 2,
			presentacion: { id: docena, nombre: 'Docena', piezas: 12 }
		});

		await quitarPresentacion(base, receta, docena);
		const { id, omitidas } = await repetirPedido(base, original);

		expect(omitidas).toEqual(['Galletas, Docena']);
		expect(await listarLineasDePedido(base, id)).toEqual([]);
		expect((await listarLineasDePedido(base, original))[0].presentacion).toEqual({
			id: docena,
			nombre: 'Docena',
			piezas: 12
		});
	});

	it('anota la venta de docenas con el nombre de la presentación y el total', async () => {
		const base = baseNueva();
		const { receta, docena } = await galletasConDocena(base);
		const ahora = new Date(2026, 11, 24, 12).getTime();

		const venta = await registrarVenta(
			base,
			{
				tipo: 'receta',
				refId: receta,
				cantidad: 2,
				presentacion: { id: docena, nombre: 'Docena', piezas: 12 }
			},
			ahora
		);

		expect(venta.nombre).toBe('Galletas, Docena');
		expect(venta.totalCentavos).toBe(76000);
	});
});
