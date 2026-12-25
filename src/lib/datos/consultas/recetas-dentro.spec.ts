import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { BaseDeDatos } from '../db';
import { guardarAjustes } from './ajustes';
import { duplicarReceta } from './duplicar-receta';
import {
	actualizarReceta,
	agregarLinea,
	crearReceta,
	eliminarLinea,
	eliminarReceta,
	obtenerReceta
} from './recetas';
import { lineasPorReceta, opcionesDeIngredientes, recetasQueUsanReceta } from './recetas-dentro';

let numero = 0;
const bases: BaseDeDatos[] = [];

async function baseConRecetas(): Promise<{
	base: BaseDeDatos;
	harina: string;
	betun: string;
	pastel: string;
}> {
	const base = new BaseDeDatos(`prueba-dentro-${numero++}`);
	bases.push(base);
	await base.open();
	const harina = await base.ingredientes.add({
		id: 'harina',
		nombre: 'Harina',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 50000,
		creadoEn: 1
	});
	const betun = await crearReceta(base, {
		nombre: 'Betún',
		piezas: 1,
		recargoPorciento: null,
		preparacion: '',
		rinde: { cantidad: 1200, unidad: 'g' }
	});
	const pastel = await crearReceta(base, {
		nombre: 'Pastel',
		piezas: 12,
		recargoPorciento: null,
		preparacion: '',
		rinde: { cantidad: 1500, unidad: 'g' }
	});
	await agregarLinea(base, pastel, betun, 300, 'g', undefined, undefined, true);
	return { base, harina, betun, pastel };
}

afterEach(async () => {
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

describe('recetas dentro de recetas en la base', () => {
	it('agrupa las líneas por receta conservando la marca de receta', () => {
		const porReceta = lineasPorReceta([
			{
				id: 'linea-1',
				recetaId: 'pastel',
				ingredienteId: 'harina',
				cantidad: 500,
				unidad: 'g'
			},
			{
				id: 'linea-2',
				recetaId: 'pastel',
				ingredienteId: 'betun',
				cantidad: 300,
				unidad: 'g',
				esReceta: true
			}
		]);
		expect(porReceta).toEqual(
			new Map([
				[
					'pastel',
					[
						{ ingredienteId: 'harina', cantidad: 500, unidad: 'g' },
						{ ingredienteId: 'betun', cantidad: 300, unidad: 'g', esReceta: true }
					]
				]
			])
		);
	});

	it('ofrece las recetas que rinden al final y sin la propia ni las que la incluyen', async () => {
		const { base, harina, betun, pastel } = await baseConRecetas();
		const sinBetun = await opcionesDeIngredientes(base, betun);
		expect(sinBetun.map((opcion) => opcion.nombre)).toEqual(['Harina']);
		expect(sinBetun[0].id).toBe(harina);

		const paraPastel = await opcionesDeIngredientes(base, pastel);
		expect(paraPastel.map((opcion) => opcion.nombre)).toEqual(['Harina', 'Betún, receta']);
		expect(paraPastel[1]).toMatchObject({
			id: betun,
			esReceta: true,
			familia: 'peso',
			cantidadBase: 1200,
			unidades: ['g', 'kg']
		});
	});

	it('ofrece unidades de cocina solo a las recetas que rinden en mililitros', async () => {
		const { base } = await baseConRecetas();
		await crearReceta(base, {
			nombre: 'Jarabe',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 1.5, unidad: 'l' }
		});
		const opciones = await opcionesDeIngredientes(base, 'otra');
		const jarabe = opciones.find((opcion) => opcion.nombre === 'Jarabe, receta');
		expect(jarabe?.unidades).toEqual(['ml', 'l', 'taza', 'cucharada', 'cucharadita']);

		await guardarAjustes(base, {
			medidas: { tazaMl: 250, cucharadaMl: 15, cucharaditaMl: 5, uso: 'gramos' }
		});
		const sinCocina = (await opcionesDeIngredientes(base, 'otra')).find(
			(opcion) => opcion.nombre === 'Jarabe, receta'
		);
		expect(sinCocina?.unidades).toEqual(['ml', 'l']);
	});

	it('ofrece unidades y docenas a las recetas que rinden en unidades', async () => {
		const { base } = await baseConRecetas();
		await crearReceta(base, {
			nombre: 'Tortillas',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 20, unidad: 'u' }
		});
		const opciones = await opcionesDeIngredientes(base, 'otra');
		const tortillas = opciones.find((opcion) => opcion.nombre === 'Tortillas, receta');
		expect(tortillas?.unidades).toEqual(['u', 'docena']);
	});

	it('no permite incluirse a sí misma ni a una receta que ya la incluye', async () => {
		const { base, betun, pastel } = await baseConRecetas();
		await expect(
			agregarLinea(base, betun, betun, 100, 'g', undefined, undefined, true)
		).rejects.toThrow();
		await expect(
			agregarLinea(base, betun, pastel, 100, 'g', undefined, undefined, true)
		).rejects.toThrow();
		expect(await base.lineasDeReceta.where('recetaId').equals(betun).toArray()).toEqual([]);
	});

	it('no borra una receta que usan otras y dice cuáles', async () => {
		const { base, betun } = await baseConRecetas();
		expect(await recetasQueUsanReceta(base, betun)).toEqual(['Pastel']);
		await expect(eliminarReceta(base, betun)).rejects.toThrow(
			'No se puede borrar: la usan Pastel.'
		);
		expect(await obtenerReceta(base, betun)).toBeDefined();
	});

	it('conserva lo que rinde al cambiar el nombre y lo quita al pedirlo sin usos', async () => {
		const { base, betun, pastel } = await baseConRecetas();
		await actualizarReceta(base, betun, {
			nombre: 'Betún de chocolate',
			piezas: 1,
			preparacion: ''
		});
		expect(await obtenerReceta(base, betun)).toMatchObject({
			nombre: 'Betún de chocolate',
			rinde: { cantidad: 1200, unidad: 'g' }
		});
		const lineas = await base.lineasDeReceta.where('recetaId').equals(pastel).toArray();
		await eliminarLinea(base, lineas[0].id);
		await actualizarReceta(base, betun, {
			nombre: 'Betún de chocolate',
			piezas: 1,
			preparacion: '',
			rinde: null
		});
		expect((await obtenerReceta(base, betun))?.rinde).toBeUndefined();
	});

	it('duplica lo que rinde y las líneas que apuntan a otras recetas', async () => {
		const { base, betun, pastel } = await baseConRecetas();
		const copia = await duplicarReceta(base, pastel, 'Pastel (copia)');
		expect(await obtenerReceta(base, copia)).toMatchObject({
			rinde: { cantidad: 1500, unidad: 'g' }
		});
		const lineas = await base.lineasDeReceta.where('recetaId').equals(copia).toArray();
		expect(lineas).toHaveLength(1);
		expect(lineas[0]).toMatchObject({ ingredienteId: betun, esReceta: true });
	});
});
