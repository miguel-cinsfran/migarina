import { describe, expect, it } from 'vitest';
import { estadoDeMascota, type PedidoDeMascota } from './mascota';

const ahora = new Date(2026, 11, 20, 12, 0, 0).getTime();

function pedido(
	estado: PedidoDeMascota['estado'],
	fechaEntrega: string,
	saldoCentavos = 0
): PedidoDeMascota {
	return { estado, fechaEntrega, saldoCentavos };
}

describe('estado de Miga', () => {
	it('cuenta como pendientes solo los pedidos sin entregar, incluso los de fecha futura', () => {
		const pedidos = [
			pedido('pendiente', '2026-12-19'),
			pedido('pendiente', '2026-12-21'),
			pedido('entregado', '2026-12-19')
		];
		expect(estadoDeMascota(pedidos, ahora).pendientes).toBe(2);
	});

	it('separa los pasados de los de hoy solo entre los pendientes', () => {
		const pedidos = [
			pedido('pendiente', '2026-12-19'),
			pedido('pendiente', '2026-12-20'),
			pedido('entregado', '2026-12-19')
		];
		expect(estadoDeMascota(pedidos, ahora)).toMatchObject({ pasados: 1, paraHoy: 1 });
	});

	it('cuenta como sin fecha la vacía y la que no usa AAAA-MM-DD', () => {
		const pedidos = [
			pedido('pendiente', ''),
			pedido('pendiente', '20/12/2026'),
			pedido('pendiente', '2026-2-3')
		];
		expect(estadoDeMascota(pedidos, ahora).sinFecha).toBe(3);
	});

	it('pone el próximo en cero cuando hay pedidos para hoy', () => {
		const pedidos = [pedido('pendiente', '2026-12-20'), pedido('pendiente', '2026-12-22')];
		expect(estadoDeMascota(pedidos, ahora).proximoDias).toBe(0);
	});

	it('toma la menor diferencia de las fechas futuras', () => {
		const cercanos = [pedido('pendiente', '2026-12-21'), pedido('pendiente', '2026-12-23')];
		expect(estadoDeMascota(cercanos, ahora).proximoDias).toBe(1);
		expect(estadoDeMascota([pedido('pendiente', '2026-12-23')], ahora).proximoDias).toBe(3);
	});

	it('deja el próximo en nulo sin fechas de hoy ni futuras', () => {
		const pedidos = [pedido('pendiente', '2026-12-19'), pedido('pendiente', '')];
		expect(estadoDeMascota(pedidos, ahora).proximoDias).toBeNull();
		expect(estadoDeMascota([], ahora).proximoDias).toBeNull();
	});

	it('suma el saldo de los entregados que todavía deben dinero', () => {
		const pedidos = [
			pedido('entregado', '2026-12-19', 500),
			pedido('entregado', '2026-12-19', 250),
			pedido('entregado', '2026-12-19', 0),
			pedido('pendiente', '2026-12-21', 900)
		];
		expect(estadoDeMascota(pedidos, ahora)).toMatchObject({
			porCobrarCantidad: 2,
			porCobrarCentavos: 750
		});
	});

	it('devuelve todo en cero con la lista vacía', () => {
		expect(estadoDeMascota([], ahora)).toEqual({
			pendientes: 0,
			pasados: 0,
			paraHoy: 0,
			sinFecha: 0,
			proximoDias: null,
			porCobrarCantidad: 0,
			porCobrarCentavos: 0
		});
	});
});
