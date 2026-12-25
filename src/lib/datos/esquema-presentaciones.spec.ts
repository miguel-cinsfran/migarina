import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseDeDatos } from './db';
import { EsquemaExportacion, VERSION_EXPORTE } from './esquema';
import { aplicarImportacion, armarExportacion, leerArchivo } from './respaldo';

function respaldoViejo() {
	return {
		version: VERSION_EXPORTE,
		fechaExportacion: 1,
		ingredientes: [
			{
				id: 'harina',
				nombre: 'Harina',
				familia: 'peso',
				cantidadBase: 1000,
				precioCentavos: 500,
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
				preparacion: '',
				creadoEn: 1
			}
		],
		lineasDeReceta: [],
		mercancias: [],
		compras: [],
		gastosDeCompra: [],
		ajustes: [
			{
				id: 1 as const,
				moneda: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 },
				recargoPorciento: 50,
				sonidos: true
			}
		],
		lineasDePedido: [
			{
				id: 'linea-1',
				pedidoId: 'pedido-1',
				tipo: 'receta' as const,
				refId: 'galletas',
				nombre: 'Galletas',
				cantidad: 2,
				precioUnitarioCentavos: 38000,
				costoUnitarioCc: 200000,
				creadoEn: 1
			}
		]
	};
}

function respaldoConPresentaciones() {
	const viejo = respaldoViejo();
	return {
		...viejo,
		recetas: [
			{
				...viejo.recetas[0],
				presentaciones: [
					{ id: 'docena', nombre: 'Docena', piezas: 12, precioCentavos: 38000 },
					{ id: 'caja', nombre: 'Caja', piezas: 24, precioCentavos: 72000 }
				]
			}
		],
		lineasDePedido: [
			{
				...viejo.lineasDePedido[0],
				precioUnitarioCentavos: 38000,
				costoUnitarioCc: 2400000,
				presentacion: { id: 'docena', nombre: 'Docena', piezas: 12 }
			}
		]
	};
}

describe('respaldo con presentaciones', () => {
	it('abre un respaldo viejo sin presentaciones', async () => {
		const archivo = respaldoViejo();
		expect(leerArchivo(JSON.stringify(archivo))).toEqual({
			archivo: EsquemaExportacion.parse(archivo)
		});
		const base = new BaseDeDatos('prueba-esquema-presentaciones-viejo');
		try {
			await aplicarImportacion(base, archivo);
			expect(await base.recetas.get('galletas')).toMatchObject({ nombre: 'Galletas' });
			expect(await base.lineasDePedido.get('linea-1')).not.toHaveProperty('presentacion');
		} finally {
			await base.delete();
		}
	});

	it('conserva las presentaciones de la receta y de la línea en un respaldo', async () => {
		const archivo = respaldoConPresentaciones();
		const base = new BaseDeDatos('prueba-esquema-presentaciones-nuevo');
		try {
			await aplicarImportacion(base, archivo);
			const exportado = await armarExportacion(base, 2);
			expect(exportado.recetas[0].presentaciones).toEqual([
				{ id: 'docena', nombre: 'Docena', piezas: 12, precioCentavos: 38000 },
				{ id: 'caja', nombre: 'Caja', piezas: 24, precioCentavos: 72000 }
			]);
			expect(exportado.lineasDePedido[0].presentacion).toEqual({
				id: 'docena',
				nombre: 'Docena',
				piezas: 12
			});
			expect(leerArchivo(JSON.stringify(exportado))).toEqual({ archivo: exportado });
		} finally {
			await base.delete();
		}
	});

	it('rechaza presentaciones con piezas o precio que no sean enteros positivos', () => {
		const archivo = respaldoConPresentaciones();
		expect(
			EsquemaExportacion.safeParse({
				...archivo,
				recetas: [
					{
						...archivo.recetas[0],
						presentaciones: [{ id: 'docena', nombre: 'Docena', piezas: 0, precioCentavos: 38000 }]
					}
				]
			}).success
		).toBe(false);
		expect(
			EsquemaExportacion.safeParse({
				...archivo,
				recetas: [
					{
						...archivo.recetas[0],
						presentaciones: [{ id: 'docena', nombre: 'Docena', piezas: 12, precioCentavos: 0 }]
					}
				]
			}).success
		).toBe(false);
		expect(
			EsquemaExportacion.safeParse({
				...archivo,
				lineasDePedido: [
					{
						...archivo.lineasDePedido[0],
						presentacion: { id: 'docena', nombre: 'Docena', piezas: 12.5 }
					}
				]
			}).success
		).toBe(false);
	});
});
