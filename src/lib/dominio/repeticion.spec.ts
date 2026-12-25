import { describe, expect, it } from 'vitest';
import { fechaSiguiente } from './repeticion';

describe('fechaSiguiente', () => {
	it('suma una semana a la fecha del pedido cuando se entrega ese día', () => {
		expect(fechaSiguiente('2026-12-25', 1, new Date(2026, 11, 25, 12).getTime())).toBe(
			'2027-01-01'
		);
	});

	it('suma dos semanas a la fecha del pedido', () => {
		expect(fechaSiguiente('2026-12-25', 2, new Date(2026, 11, 25, 12).getTime())).toBe(
			'2027-01-08'
		);
	});

	it('no adelanta la fecha si se entrega un día antes', () => {
		expect(fechaSiguiente('2026-12-25', 1, new Date(2026, 11, 24, 12).getTime())).toBe(
			'2027-01-01'
		);
	});

	it('sigue sumando hasta pasar el día en que se entregó', () => {
		expect(fechaSiguiente('2026-12-25', 1, new Date(2027, 0, 10, 12).getTime())).toBe('2027-01-15');
	});

	it('salta la fecha misma en que se entregó si ya era el día de la repetición', () => {
		expect(fechaSiguiente('2027-01-01', 1, new Date(2027, 0, 8, 12).getTime())).toBe('2027-01-15');
	});

	it('cruza un cambio de horario y conserva el día de la semana', () => {
		const zonaAnterior = process.env.TZ;
		process.env.TZ = 'America/New_York';
		try {
			const entrega = new Date(2026, 10, 1, 0, 0).getTime();
			const siguiente = fechaSiguiente('2026-11-01', 1, entrega);
			expect(siguiente).toBe('2026-11-08');
			expect(new Date(2026, 10, 8).getDay()).toBe(new Date(2026, 10, 1).getDay());
		} finally {
			if (zonaAnterior === undefined) delete process.env.TZ;
			else process.env.TZ = zonaAnterior;
		}
	});
});
