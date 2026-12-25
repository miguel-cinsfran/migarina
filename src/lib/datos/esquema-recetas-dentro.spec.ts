import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseDeDatos } from './db';
import { EsquemaExportacion } from './esquema';
import { aplicarImportacion, armarExportacion, leerArchivo } from './respaldo';

let numero = 0;
const bases: BaseDeDatos[] = [];

function baseNueva(): BaseDeDatos {
	const base = new BaseDeDatos(`prueba-esquema-dentro-${numero++}`);
	bases.push(base);
	return base;
}

const respaldoViejo = {
	version: 1,
	fechaExportacion: 0,
	ingredientes: [
		{
			id: 'harina',
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000,
			creadoEn: 1
		}
	],
	cambiosDePrecio: [],
	recetas: [
		{
			id: 'galletas',
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			creadoEn: 2
		}
	],
	lineasDeReceta: [
		{
			id: 'linea',
			recetaId: 'galletas',
			ingredienteId: 'harina',
			cantidad: 500,
			unidad: 'g'
		}
	],
	mercancias: [],
	compras: [],
	gastosDeCompra: [],
	ajustes: [
		{
			id: 1,
			moneda: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 },
			recargoPorciento: 50,
			sonidos: true
		}
	]
};

describe('respaldo con recetas dentro de recetas', () => {
	it('conserva lo que rinde y la marca de receta en el ida y vuelta', async () => {
		const origen = baseNueva();
		await origen.recetas.add({
			id: 'betun',
			nombre: 'Betún',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 1.2, unidad: 'kg' },
			creadoEn: 1
		});
		await origen.recetas.add({
			id: 'pastel',
			nombre: 'Pastel',
			piezas: 12,
			recargoPorciento: null,
			preparacion: '',
			creadoEn: 2
		});
		await origen.lineasDeReceta.add({
			id: 'linea',
			recetaId: 'pastel',
			ingredienteId: 'betun',
			cantidad: 300,
			unidad: 'g',
			esReceta: true
		});

		const exportado = await armarExportacion(origen);
		const leido = leerArchivo(JSON.stringify(exportado));
		expect('archivo' in leido).toBe(true);
		if (!('archivo' in leido)) return;
		const destino = baseNueva();
		await aplicarImportacion(destino, leido.archivo);

		expect(await destino.recetas.get('betun')).toMatchObject({
			rinde: { cantidad: 1.2, unidad: 'kg' }
		});
		expect(await destino.lineasDeReceta.get('linea')).toMatchObject({
			ingredienteId: 'betun',
			esReceta: true
		});
	});

	it('abre un respaldo viejo sin rinde ni marcas de receta', async () => {
		expect(EsquemaExportacion.safeParse(respaldoViejo).success).toBe(true);
		const leido = leerArchivo(JSON.stringify(respaldoViejo));
		expect('archivo' in leido).toBe(true);
		if (!('archivo' in leido)) return;
		const destino = baseNueva();
		await aplicarImportacion(destino, leido.archivo);
		expect(await destino.recetas.get('galletas')).toMatchObject({ nombre: 'Galletas' });
		expect(await destino.lineasDeReceta.get('linea')).toMatchObject({ cantidad: 500 });
	});

	it('rechaza un rinde de cero o en una unidad de cocina', () => {
		const receta = respaldoViejo.recetas[0];
		expect(
			EsquemaExportacion.safeParse({
				...respaldoViejo,
				recetas: [{ ...receta, rinde: { cantidad: 0, unidad: 'g' } }]
			}).success
		).toBe(false);
		expect(
			EsquemaExportacion.safeParse({
				...respaldoViejo,
				recetas: [{ ...receta, rinde: { cantidad: 500, unidad: 'taza' } }]
			}).success
		).toBe(false);
	});

	it('acepta un rinde en unidades y rechaza una unidad que no existe', () => {
		const receta = respaldoViejo.recetas[0];
		expect(
			EsquemaExportacion.safeParse({
				...respaldoViejo,
				recetas: [{ ...receta, rinde: { cantidad: 20, unidad: 'u' } }]
			}).success
		).toBe(true);
		expect(
			EsquemaExportacion.safeParse({
				...respaldoViejo,
				recetas: [{ ...receta, rinde: { cantidad: 20, unidad: 'puñado' } }]
			}).success
		).toBe(false);
	});

	it('exporta e importa un rinde en unidades', async () => {
		const origen = baseNueva();
		await origen.recetas.add({
			id: 'tortillas',
			nombre: 'Tortillas',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 20, unidad: 'u' },
			creadoEn: 1
		});
		const exportado = await armarExportacion(origen);
		const leido = leerArchivo(JSON.stringify(exportado));
		expect('archivo' in leido).toBe(true);
		if (!('archivo' in leido)) return;
		const destino = baseNueva();
		await aplicarImportacion(destino, leido.archivo);
		expect(await destino.recetas.get('tortillas')).toMatchObject({
			rinde: { cantidad: 20, unidad: 'u' }
		});
	});
});
