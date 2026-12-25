import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { DIBUJOS } from '$lib/dominio/dibujos';
import { duplicarReceta } from './consultas/duplicar-receta';
import { crearReceta, obtenerReceta } from './consultas/recetas';
import { BaseDeDatos } from './db';
import { EsquemaExportacion, VERSION_EXPORTE } from './esquema';
import { aplicarImportacion, armarExportacion, leerArchivo } from './respaldo';

let numero = 0;
const bases: BaseDeDatos[] = [];

function baseNueva(): BaseDeDatos {
	const base = new BaseDeDatos(`prueba-esquema-dibujo-${numero++}`);
	bases.push(base);
	return base;
}

const respaldoViejo = {
	version: 5,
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

describe('dibujo en el respaldo', () => {
	it('acepta cada dibujo de la lista y no sube la versión', () => {
		expect(VERSION_EXPORTE).toBe(5);
		for (const dibujo of DIBUJOS) {
			const resultado = EsquemaExportacion.safeParse({
				...respaldoViejo,
				recetas: [{ ...respaldoViejo.recetas[0], dibujo }]
			});
			expect(resultado.success, dibujo).toBe(true);
		}
	});

	it('rechaza un dibujo que no existe', () => {
		const resultado = EsquemaExportacion.safeParse({
			...respaldoViejo,
			recetas: [{ ...respaldoViejo.recetas[0], dibujo: 'brocoli' }]
		});
		expect(resultado.success).toBe(false);
		expect(
			leerArchivo(
				JSON.stringify({
					...respaldoViejo,
					recetas: [{ ...respaldoViejo.recetas[0], dibujo: 'brocoli' }]
				})
			)
		).toEqual({ motivo: 'formato' });
	});

	it('abre una receta vieja sin el campo', () => {
		expect(EsquemaExportacion.safeParse(respaldoViejo).success).toBe(true);
		expect('archivo' in leerArchivo(JSON.stringify(respaldoViejo))).toBe(true);
	});

	it('conserva el dibujo en el ida y vuelta del respaldo', async () => {
		const origen = baseNueva();
		await origen.recetas.add({
			id: 'galletas',
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			preparacion: '',
			dibujo: 'chile',
			creadoEn: 1
		});

		const exportado = await armarExportacion(origen);
		const leido = leerArchivo(JSON.stringify(exportado));
		expect('archivo' in leido).toBe(true);
		if (!('archivo' in leido)) return;
		const destino = baseNueva();
		await aplicarImportacion(destino, leido.archivo);

		expect(await destino.recetas.get('galletas')).toMatchObject({ dibujo: 'chile' });
	});
});

describe('duplicarReceta con dibujo', () => {
	it('conserva el dibujo elegido', async () => {
		const base = baseNueva();
		const original = await crearReceta(base, {
			nombre: 'Salsa roja',
			piezas: 12,
			recargoPorciento: null,
			preparacion: '',
			dibujo: 'queso'
		});

		const copia = await duplicarReceta(base, original, 'Salsa roja (copia)');

		expect((await obtenerReceta(base, copia))?.dibujo).toBe('queso');
		expect((await obtenerReceta(base, original))?.dibujo).toBe('queso');
	});

	it('no agrega el campo cuando la original no lo tiene', async () => {
		const base = baseNueva();
		const original = await crearReceta(base, {
			nombre: 'Lomito',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});

		const copia = await duplicarReceta(base, original, 'Lomito (copia)');

		expect((await obtenerReceta(base, copia))?.dibujo).toBeUndefined();
	});
});
