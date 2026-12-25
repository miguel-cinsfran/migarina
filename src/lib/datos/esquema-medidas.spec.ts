import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { BaseDeDatos } from './db';
import { EsquemaExportacion, VERSION_EXPORTE } from './esquema';
import { aplicarImportacion, armarExportacion, leerArchivo } from './respaldo';

let numero = 0;
const bases: BaseDeDatos[] = [];

function baseNueva(): BaseDeDatos {
	const base = new BaseDeDatos(`prueba-medidas-${numero++}`);
	bases.push(base);
	return base;
}

afterEach(async () => {
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

const medidas = {
	tazaMl: 250,
	cucharadaMl: 15,
	cucharaditaMl: 5,
	uso: 'ambas' as const
};

describe('respaldo con medidas de cocina', () => {
	it('acepta unidades de cocina, peso de taza y medidas sin subir la versión', () => {
		expect(VERSION_EXPORTE).toBe(5);
		const resultado = EsquemaExportacion.safeParse({
			version: VERSION_EXPORTE,
			fechaExportacion: 0,
			ingredientes: [
				{
					id: 'harina',
					nombre: 'Harina',
					familia: 'peso',
					cantidadBase: 1000,
					precioCentavos: 50000,
					gramosPorTaza: 120,
					creadoEn: 0
				}
			],
			cambiosDePrecio: [],
			recetas: [],
			lineasDeReceta: [
				{
					id: 'linea-1',
					recetaId: 'galletas',
					ingredienteId: 'harina',
					cantidad: 2.5,
					unidad: 'taza',
					creadoEn: 0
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
					sonidos: true,
					medidas
				}
			]
		});

		expect(resultado.success).toBe(true);
		if (!resultado.success) return;
		expect(resultado.data.lineasDeReceta[0].unidad).toBe('taza');
		expect(resultado.data.ingredientes[0].gramosPorTaza).toBe(120);
		expect(resultado.data.ajustes[0].medidas).toEqual(medidas);
	});

	it('conserva la unidad, el peso y las medidas al exportar e importar', async () => {
		const base = baseNueva();
		await base.open();
		await base.ingredientes.add({
			id: 'harina',
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000,
			gramosPorTaza: 120,
			creadoEn: 1
		});
		await base.recetas.add({
			id: 'galletas',
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			preparacion: '',
			creadoEn: 2
		});
		await base.lineasDeReceta.add({
			id: 'linea-1',
			recetaId: 'galletas',
			ingredienteId: 'harina',
			cantidad: 2.5,
			unidad: 'taza',
			creadoEn: 3
		});
		await base.ajustes.put({
			id: 1,
			moneda: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 },
			recargoPorciento: 50,
			sonidos: true,
			medidas
		});

		const exportado = await armarExportacion(base, 1);
		expect(exportado.version).toBe(5);
		expect(leerArchivo(JSON.stringify(exportado))).toMatchObject({ archivo: exportado });

		const copia = baseNueva();
		await copia.open();
		await aplicarImportacion(copia, exportado);
		expect(await copia.lineasDeReceta.get('linea-1')).toMatchObject({
			cantidad: 2.5,
			unidad: 'taza'
		});
		expect(await copia.ingredientes.get('harina')).toMatchObject({ gramosPorTaza: 120 });
		expect(await copia.ajustes.get(1)).toMatchObject({ medidas });
	});
});
