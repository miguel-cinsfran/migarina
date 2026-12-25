import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	crearMercancia,
	crearReceta,
	FaltaPrecio,
	listarPedidos,
	obtenerPedido,
	registrarVenta,
	resumenDeVentasActual
} from '$lib/datos/consultas';
import { BaseDeDatos } from '../db';

let numero = 0;
const bases: BaseDeDatos[] = [];

function baseNueva(): BaseDeDatos {
	const base = new BaseDeDatos(`prueba-ventas-${numero++}`);
	bases.push(base);
	return base;
}

afterEach(async () => {
	vi.restoreAllMocks();
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

describe('registrarVenta', () => {
	it('vender 5 galletas a $35.00 deja un pedido entregado y cobrado que cuenta en las ventas', async () => {
		const base = baseNueva();
		const galletas = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		const ahora = new Date(2026, 11, 24, 12).getTime();

		const resultado = await registrarVenta(
			base,
			{ tipo: 'receta', refId: galletas, cantidad: 5, precioUnitarioCentavos: 3500 },
			ahora
		);

		expect(resultado).toEqual({
			id: expect.any(String),
			nombre: 'Galletas',
			totalCentavos: 17500
		});
		expect(await obtenerPedido(base, resultado.id)).toMatchObject({
			clienteId: null,
			fechaEntrega: '',
			horaEntrega: '',
			lugarEntrega: '',
			envioCentavos: 0,
			notas: '',
			estado: 'entregado',
			creadoEn: ahora,
			entregadoEn: ahora,
			pagos: [expect.objectContaining({ montoCentavos: 17500, fecha: ahora })]
		});
		expect(await listarPedidos(base)).toMatchObject([
			{ totalCentavos: 17500, saldoCentavos: 0, nombreCliente: null }
		]);
		const resumen = await resumenDeVentasActual(base, new Date(ahora));
		expect(resumen.semana).toMatchObject({ pedidos: 1, cobradoCentavos: 17500 });
	});

	it('sin precio para una mercancía sin costo falla y no deja ningún pedido', async () => {
		const base = baseNueva();
		const taza = await crearMercancia(base, 'Taza', null);
		const ahora = new Date(2026, 11, 24, 12).getTime();

		await expect(
			registrarVenta(base, { tipo: 'mercancia', refId: taza, cantidad: 1 }, ahora)
		).rejects.toBeInstanceOf(FaltaPrecio);
		expect(await base.pedidos.count()).toBe(0);
		expect(await base.lineasDePedido.count()).toBe(0);
	});
});
