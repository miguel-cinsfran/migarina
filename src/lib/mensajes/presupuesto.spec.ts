import { describe, expect, it } from 'vitest';
import { M, type DatosDePresupuesto } from './ui';
import type { Moneda } from '$lib/dominio/tipos';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };

const base: DatosDePresupuesto = {
	nombreCliente: 'María',
	entrega: '3 de octubre de 2026',
	lineas: [
		{ nombre: 'Galletas de chocolate', cantidad: 24, precioUnitarioCentavos: 3550 },
		{ nombre: 'Platos', cantidad: 3, precioUnitarioCentavos: 2550 }
	],
	totalCentavos: 92850,
	pagadoCentavos: 20000,
	saldoCentavos: 72850
};

describe('presupuesto', () => {
	it('arma el texto completo con cliente, entrega y lo pagado', () => {
		expect(M.pedidos.presupuesto(base, moneda)).toBe(
			[
				'Pedido de María',
				'Entrega: 3 de octubre de 2026',
				'24 Galletas de chocolate a $35.50: $852.00',
				'3 Platos a $25.50: $76.50',
				'Total: $928.50',
				'Pagado: $200.00',
				'Falta pagar: $728.50'
			].join('\n')
		);
	});

	it('dice la hora, el lugar y el envío antes del total', () => {
		const texto = M.pedidos.presupuesto(
			{
				...base,
				entrega: '26 de diciembre de 2026 a las 3:30 de la tarde',
				lugar: 'Mercado Central',
				envioCentavos: 4000,
				totalCentavos: 96850,
				saldoCentavos: 76850
			},
			moneda
		);
		expect(texto.split('\n')).toEqual([
			'Pedido de María',
			'Entrega: 26 de diciembre de 2026 a las 3:30 de la tarde',
			'Lugar: Mercado Central',
			'24 Galletas de chocolate a $35.50: $852.00',
			'3 Platos a $25.50: $76.50',
			'Envío: $40.00',
			'Total: $968.50',
			'Pagado: $200.00',
			'Falta pagar: $768.50'
		]);
	});

	it('sin cliente empieza con Pedido', () => {
		const texto = M.pedidos.presupuesto({ ...base, nombreCliente: null }, moneda);
		expect(texto.split('\n')[0]).toBe('Pedido');
		expect(texto).toContain('Entrega: 3 de octubre de 2026');
	});

	it('sin fecha no lleva el renglón de entrega', () => {
		const texto = M.pedidos.presupuesto({ ...base, entrega: '' }, moneda);
		expect(texto).not.toContain('Entrega:');
		expect(texto.split('\n')[0]).toBe('Pedido de María');
		expect(texto).toContain('Total: $928.50');
	});

	it('sin pagos no lleva Pagado ni falta pagar', () => {
		const texto = M.pedidos.presupuesto(
			{ ...base, pagadoCentavos: 0, saldoCentavos: 92850 },
			moneda
		);
		expect(texto).not.toContain('Pagado:');
		expect(texto).not.toContain('Falta pagar:');
		expect(texto).toContain('Total: $928.50');
	});

	it('sin negocio sale exactamente igual que antes', () => {
		expect(M.pedidos.presupuesto(base, moneda)).toBe(
			[
				'Pedido de María',
				'Entrega: 3 de octubre de 2026',
				'24 Galletas de chocolate a $35.50: $852.00',
				'3 Platos a $25.50: $76.50',
				'Total: $928.50',
				'Pagado: $200.00',
				'Falta pagar: $728.50'
			].join('\n')
		);
	});

	it('con negocio y saldo empieza con el nombre y termina con cómo pagar', () => {
		expect(
			M.pedidos.presupuesto(
				{
					...base,
					nombreNegocio: 'Dulces Abril',
					comoPagar: 'Transferencia a la cuenta 1234'
				},
				moneda
			)
		).toBe(
			[
				'Dulces Abril',
				'Pedido de María',
				'Entrega: 3 de octubre de 2026',
				'24 Galletas de chocolate a $35.50: $852.00',
				'3 Platos a $25.50: $76.50',
				'Total: $928.50',
				'Pagado: $200.00',
				'Falta pagar: $728.50',
				'Cómo pagar: Transferencia a la cuenta 1234'
			].join('\n')
		);
	});

	it('con negocio y todo pagado no dice cómo pagar', () => {
		const texto = M.pedidos.presupuesto(
			{
				...base,
				nombreNegocio: 'Dulces Abril',
				comoPagar: 'Transferencia a la cuenta 1234',
				pagadoCentavos: 92850,
				saldoCentavos: 0
			},
			moneda
		);
		expect(texto.split('\n')[0]).toBe('Dulces Abril');
		expect(texto).not.toContain('Cómo pagar:');
	});
});

describe('repetidoSin', () => {
	it('con un nombre', () => {
		expect(M.pedidos.repetidoSin(['Pan'])).toBe('Pedido repetido sin Pan, que ya no existe.');
	});

	it('con dos nombres', () => {
		expect(M.pedidos.repetidoSin(['Pan', 'Flan'])).toBe(
			'Pedido repetido sin Pan y Flan, que ya no existen.'
		);
	});

	it('con tres nombres', () => {
		expect(M.pedidos.repetidoSin(['Pan', 'Flan', 'Tarta'])).toBe(
			'Pedido repetido sin Pan, Flan y Tarta, que ya no existen.'
		);
	});
});
