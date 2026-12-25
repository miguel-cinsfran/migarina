import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	agregarGastoDeReceta,
	agregarLinea,
	cambiarGastoDeReceta,
	cambiarLinea,
	costoDeReceta,
	crearDecoracion,
	crearIngrediente,
	crearReceta,
	duplicarReceta,
	eliminarReceta,
	listarDecoracionesDeReceta,
	listarGastosDeReceta,
	listarLineas,
	marcarDecoracionDeReceta,
	obtenerReceta
} from '$lib/datos/consultas';
import { BaseDeDatos } from '../db';

let numero = 0;
const bases: BaseDeDatos[] = [];

function baseNueva(): BaseDeDatos {
	const base = new BaseDeDatos(`prueba-duplicar-receta-${numero++}`);
	bases.push(base);
	return base;
}

async function recetaCompleta(base: BaseDeDatos): Promise<string> {
	const harina = await crearIngrediente(base, {
		nombre: 'Harina',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 20000
	});
	const azucar = await crearIngrediente(base, {
		nombre: 'Azúcar',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 30000
	});
	const receta = await crearReceta(base, {
		nombre: 'Galletas',
		piezas: 12,
		recargoPorciento: 30,
		preparacion: 'Mezclar y hornear.'
	});
	await agregarLinea(base, receta, harina, 500, 'g');
	await agregarLinea(base, receta, azucar, 200, 'g');
	await agregarGastoDeReceta(base, receta, 'Gas', 1500, 'tanda', 1700000001000);
	const crema = await crearDecoracion(base, { nombre: 'Crema', precioCentavos: 2500 });
	await crearDecoracion(base, { nombre: 'Sin usar', precioCentavos: 1000 });
	await marcarDecoracionDeReceta(base, receta, crema, true);
	return receta;
}

afterEach(async () => {
	vi.restoreAllMocks();
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

describe('duplicarReceta', () => {
	it('copia líneas, gastos y decoraciones marcadas con el mismo costo por pieza, sin cambiar la original', async () => {
		const base = baseNueva();
		const original = await recetaCompleta(base);
		const recetaOriginal = await obtenerReceta(base, original);
		const ahora = 1700000005000;

		const copia = await duplicarReceta(base, original, 'Galletas (copia)', ahora);

		expect(copia).not.toBe(original);
		expect(await obtenerReceta(base, copia)).toEqual({
			id: copia,
			nombre: 'Galletas (copia)',
			piezas: 12,
			recargoPorciento: 30,
			preparacion: 'Mezclar y hornear.',
			creadoEn: ahora
		});
		const lineasOriginales = await listarLineas(base, original);
		const lineasCopia = await listarLineas(base, copia);
		const camposLinea = ({ ingredienteId, cantidad, unidad }: (typeof lineasCopia)[number]) => ({
			ingredienteId,
			cantidad,
			unidad
		});
		const porIngrediente = (lineas: typeof lineasCopia) =>
			lineas.map(camposLinea).sort((a, b) => a.ingredienteId.localeCompare(b.ingredienteId));
		expect(porIngrediente(lineasCopia)).toEqual(porIngrediente(lineasOriginales));
		expect(lineasCopia.map((linea) => linea.id)).not.toEqual(
			lineasOriginales.map((linea) => linea.id)
		);

		const gastosOriginales = await listarGastosDeReceta(base, original);
		const gastosCopia = await listarGastosDeReceta(base, copia);
		expect(gastosCopia).toHaveLength(1);
		expect(gastosCopia[0]).toMatchObject({
			concepto: 'Gas',
			montoCentavos: 1500,
			cada: 'tanda',
			creadoEn: ahora
		});
		expect(gastosCopia[0].id).not.toBe(gastosOriginales[0].id);

		expect(await listarDecoracionesDeReceta(base, copia)).toEqual(
			await listarDecoracionesDeReceta(base, original)
		);
		expect(await base.decoracionesDeReceta.where('recetaId').equals(copia).count()).toBe(1);

		expect((await costoDeReceta(base, copia)).porPiezaCc).toBe(
			(await costoDeReceta(base, original)).porPiezaCc
		);
		expect(await obtenerReceta(base, original)).toEqual(recetaOriginal);
		expect(await listarLineas(base, original)).toEqual(lineasOriginales);
		expect(await listarGastosDeReceta(base, original)).toEqual(gastosOriginales);
	});

	it('duplicar una receta copia sus minutos de trabajo', async () => {
		const base = baseNueva();
		const original = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			preparacion: '',
			minutosDeTrabajo: 90
		});

		const copia = await duplicarReceta(base, original, 'Galletas (copia)');

		expect((await obtenerReceta(base, copia))?.minutosDeTrabajo).toBe(90);
	});

	it('eliminar la copia no toca la original', async () => {
		const base = baseNueva();
		const original = await recetaCompleta(base);
		const costoAntes = (await costoDeReceta(base, original)).porPiezaCc;
		const copia = await duplicarReceta(base, original, 'Galletas (copia)');

		await eliminarReceta(base, copia);

		expect(await obtenerReceta(base, original)).toMatchObject({ id: original, nombre: 'Galletas' });
		expect(await listarLineas(base, original)).toHaveLength(2);
		expect(await listarGastosDeReceta(base, original)).toHaveLength(1);
		expect(await listarDecoracionesDeReceta(base, original)).toHaveLength(1);
		expect((await costoDeReceta(base, original)).porPiezaCc).toBe(costoAntes);
	});

	it('lanza si la receta no existe', async () => {
		const base = baseNueva();
		await expect(duplicarReceta(base, 'inexistente', 'Copia')).rejects.toThrow();
	});
});

describe('cambiarLinea y cambiarGastoDeReceta', () => {
	it('cambiar 600 g a 0.65 kg cambia el costo sin alterar el orden', async () => {
		const base = baseNueva();
		const receta = await recetaCompleta(base);
		const antes = await listarLineas(base, receta);
		const harina = antes.find((linea) => linea.nombre === 'Harina')!;
		const costoAntes = await costoDeReceta(base, receta);

		await cambiarLinea(base, harina.id, 0.65, 'kg');

		const despues = await listarLineas(base, receta);
		expect(despues.map((linea) => linea.id)).toEqual(antes.map((linea) => linea.id));
		expect(despues.find((linea) => linea.id === harina.id)).toMatchObject({
			ingredienteId: harina.ingredienteId,
			cantidad: 0.65,
			unidad: 'kg'
		});
		const costoDespues = await costoDeReceta(base, receta);
		expect(costoDespues.ingredientesCc).toBe(costoAntes.ingredientesCc + 300000);
		expect(costoDespues.porPiezaCc).not.toBe(costoAntes.porPiezaCc);
	});

	it('cambiar un gasto a pieza cambia el costo sin alterar el orden ni la fecha de alta', async () => {
		const base = baseNueva();
		const receta = await recetaCompleta(base);
		await agregarGastoDeReceta(base, receta, 'Pasaje', 1000, 'tanda', 1700000002000);
		const antes = await listarGastosDeReceta(base, receta);
		const costoAntes = await costoDeReceta(base, receta);

		await cambiarGastoDeReceta(base, antes[0].id, 'Bolsita', 300, 'pieza');

		const despues = await listarGastosDeReceta(base, receta);
		expect(despues.map((gasto) => gasto.id)).toEqual(antes.map((gasto) => gasto.id));
		expect(despues[0]).toMatchObject({
			concepto: 'Bolsita',
			montoCentavos: 300,
			cada: 'pieza',
			creadoEn: antes[0].creadoEn
		});
		expect(despues[1]).toEqual(antes[1]);
		const costoDespues = await costoDeReceta(base, receta);
		expect(costoDespues.gastosCc).toBe((12 * 300 + 1000) * 100);
		expect(costoDespues.porPiezaCc).not.toBe(costoAntes.porPiezaCc);
	});

	it('lanza si el id de la línea o del gasto no existe', async () => {
		const base = baseNueva();
		await expect(cambiarLinea(base, 'linea-inexistente', 650, 'g')).rejects.toThrow();
		await expect(
			cambiarGastoDeReceta(base, 'gasto-inexistente', 'Gas', 2000, 'tanda')
		).rejects.toThrow();
	});
});
