import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { BaseDeDatos } from '../db';
import { guardarAjustes } from './ajustes';
import { anotarPrecioConImpacto, recetasConCantidadDeIngrediente } from './ingredientes';
import { agregarLinea, crearReceta } from './recetas';

let numero = 0;
const bases: BaseDeDatos[] = [];

function baseNueva(): BaseDeDatos {
	const base = new BaseDeDatos(`prueba-ingredientes-${numero++}`);
	bases.push(base);
	return base;
}

afterEach(async () => {
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

describe('recetas que llevan un ingrediente', () => {
	it('ordena las cantidades en unidad base con las medidas de los ajustes y deja al final las nulas', async () => {
		const base = baseNueva();
		await base.open();
		await base.ingredientes.bulkAdd([
			{
				id: 'harina',
				nombre: 'Harina',
				familia: 'peso',
				cantidadBase: 1000,
				precioCentavos: 50000,
				gramosPorTaza: 120,
				creadoEn: 1
			},
			{
				id: 'sal',
				nombre: 'Sal',
				familia: 'peso',
				cantidadBase: 1000,
				precioCentavos: 20000,
				creadoEn: 2
			}
		]);
		const pan = await crearReceta(base, {
			nombre: 'Pan',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, pan, 'harina', 2, 'taza');
		await agregarLinea(base, pan, 'harina', 100, 'g');
		await agregarLinea(base, pan, 'harina', 1, 'kg');
		await agregarLinea(base, pan, 'harina', 3, 'cucharada');
		await agregarLinea(base, pan, 'sal', 2, 'taza');
		await agregarLinea(base, pan, 'sal', 50, 'g');
		await guardarAjustes(base, {
			medidas: { tazaMl: 250, cucharadaMl: 15, cucharaditaMl: 5, uso: 'ambas' }
		});

		const [fila] = await recetasConCantidadDeIngrediente(base, 'harina');
		expect(fila.cantidades).toEqual([
			{ cantidad: 3, unidad: 'cucharada' },
			{ cantidad: 100, unidad: 'g' },
			{ cantidad: 2, unidad: 'taza' },
			{ cantidad: 1, unidad: 'kg' }
		]);
		const [sal] = await recetasConCantidadDeIngrediente(base, 'sal');
		expect(sal.cantidades).toEqual([
			{ cantidad: 50, unidad: 'g' },
			{ cantidad: 2, unidad: 'taza' }
		]);
	});

	it('el aviso de precio cuenta también las recetas que lo llevan a través de otra', async () => {
		const base = baseNueva();
		await base.open();
		await base.ingredientes.add({
			id: 'mantequilla',
			nombre: 'Mantequilla',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 100000,
			creadoEn: 1
		});
		const betun = await crearReceta(base, {
			nombre: 'Betún',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 1200, unidad: 'g' }
		});
		await agregarLinea(base, betun, 'mantequilla', 500, 'g');
		const pastel = await crearReceta(base, {
			nombre: 'Pastel',
			piezas: 10,
			recargoPorciento: 50,
			preparacion: ''
		});
		await agregarLinea(base, pastel, betun, 300, 'g', undefined, undefined, true);

		const impacto = await anotarPrecioConImpacto(base, 'mantequilla', 120000, 1000, 2);
		expect(impacto.recetas.map((receta) => receta.nombre)).toEqual(['Betún', 'Pastel']);
		expect(impacto.recetas[1]).toMatchObject({
			nombre: 'Pastel',
			precioAntesCentavos: 1900,
			precioDespuesCentavos: 2250
		});
	});
});
