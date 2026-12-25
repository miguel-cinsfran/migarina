import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BaseDeDatos, type Pedido } from './db';
import { EsquemaExportacion } from './esquema';
import { aplicarImportacion, armarExportacion } from './respaldo';

const base = {
	version: 5,
	fechaExportacion: 0,
	ingredientes: [],
	cambiosDePrecio: [],
	recetas: [],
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
	]
};

const pedido: Pedido = {
	id: 'pedido-1',
	clienteId: null,
	fechaEntrega: '2026-12-25',
	horaEntrega: '15:30',
	lugarEntrega: '',
	envioCentavos: 0,
	pagos: [],
	notas: '',
	estado: 'pendiente',
	creadoEn: 1,
	entregadoEn: null,
	repiteCada: 1,
	siguienteId: 'pedido-2'
};

let numero = 0;
const bases: BaseDeDatos[] = [];

function baseNueva(): BaseDeDatos {
	const baseDatos = new BaseDeDatos(`prueba-esquema-repeticion-${numero++}`);
	bases.push(baseDatos);
	return baseDatos;
}

afterEach(async () => {
	vi.restoreAllMocks();
	await Promise.all(bases.splice(0).map((una) => una.delete()));
});

describe('repetición en el respaldo', () => {
	it('conserva repiteCada y siguienteId al leer un respaldo', () => {
		const resultado = EsquemaExportacion.parse({ ...base, pedidos: [pedido] });
		expect(resultado.pedidos[0]).toMatchObject({ repiteCada: 1, siguienteId: 'pedido-2' });
		expect(
			EsquemaExportacion.parse({
				...base,
				pedidos: [{ ...pedido, repiteCada: 2, siguienteId: undefined }]
			}).pedidos[0]
		).toMatchObject({ repiteCada: 2 });
	});

	it('rechaza un repiteCada que no sea 1 ni 2', () => {
		expect(
			EsquemaExportacion.safeParse({
				...base,
				pedidos: [{ ...pedido, repiteCada: 3 }]
			}).success
		).toBe(false);
	});

	it('no guarda repiteCada cuando no hay fecha de entrega', () => {
		const resultado = EsquemaExportacion.parse({
			...base,
			pedidos: [{ ...pedido, fechaEntrega: '', repiteCada: 1 }]
		});
		expect(resultado.pedidos[0].repiteCada).toBeUndefined();
	});

	it('conserva los dos campos en un respaldo exportado e importado', async () => {
		const origen = baseNueva();
		await origen.pedidos.add(pedido);
		const destino = baseNueva();

		const exportado = await armarExportacion(origen);
		await aplicarImportacion(destino, exportado);

		expect(await destino.pedidos.get(pedido.id)).toMatchObject({
			repiteCada: 1,
			siguienteId: 'pedido-2'
		});
	});
});
