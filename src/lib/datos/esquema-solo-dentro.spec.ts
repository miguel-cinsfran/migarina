import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseDeDatos } from './db';
import { EsquemaExportacion } from './esquema';
import { aplicarImportacion, armarExportacion, leerArchivo } from './respaldo';

let numero = 0;
const bases: BaseDeDatos[] = [];

function baseNueva(): BaseDeDatos {
	const base = new BaseDeDatos(`prueba-esquema-solo-dentro-${numero++}`);
	bases.push(base);
	return base;
}

const respaldoViejo = {
	version: 1,
	fechaExportacion: 0,
	ingredientes: [],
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
	lineasDeReceta: [],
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

describe('respaldo con recetas que solo se usan dentro de otras', () => {
	it('conserva la marca en el ida y vuelta', async () => {
		const origen = baseNueva();
		await origen.recetas.add({
			id: 'betun',
			nombre: 'Betún',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 1200, unidad: 'g' },
			soloDentro: true,
			creadoEn: 1
		});

		const exportado = await armarExportacion(origen);
		const leido = leerArchivo(JSON.stringify(exportado));
		expect('archivo' in leido).toBe(true);
		if (!('archivo' in leido)) return;
		const destino = baseNueva();
		await aplicarImportacion(destino, leido.archivo);

		expect(await destino.recetas.get('betun')).toMatchObject({
			piezas: 1,
			rinde: { cantidad: 1200, unidad: 'g' },
			soloDentro: true
		});
	});

	it('abre un respaldo viejo sin la marca', () => {
		expect(EsquemaExportacion.safeParse(respaldoViejo).success).toBe(true);
		const leido = leerArchivo(JSON.stringify(respaldoViejo));
		expect('archivo' in leido).toBe(true);
	});

	it('rechaza la marca sin rinde', () => {
		expect(
			EsquemaExportacion.safeParse({
				...respaldoViejo,
				recetas: [{ ...respaldoViejo.recetas[0], soloDentro: true }]
			}).success
		).toBe(false);
	});
});
