import { describe, expect, it } from 'vitest';
import { estaMarcado, loQueFaltaComprar } from './por-comprar';

describe('loQueFaltaComprar', () => {
	it('resta lo que hay en casa y prorratea el costo', () => {
		const falta = loQueFaltaComprar(
			{
				items: [
					{
						ingredienteId: 'harina',
						nombre: 'Harina',
						familia: 'peso',
						cantidad: 1500,
						costoCc: 75000
					}
				],
				totalCc: 75000,
				faltantes: []
			},
			{ harina: 500 }
		);

		expect(falta.items).toEqual([
			{
				ingredienteId: 'harina',
				nombre: 'Harina',
				familia: 'peso',
				cantidad: 1000,
				costoCc: 50000
			}
		]);
		expect(falta.totalCc).toBe(50000);
		expect(falta.alcanzan).toEqual([]);
		expect(falta.faltantes).toEqual([]);
	});

	it('saca de las casillas lo que ya alcanza y no lo suma al total', () => {
		const falta = loQueFaltaComprar(
			{
				items: [
					{
						ingredienteId: 'harina',
						nombre: 'Harina',
						familia: 'peso',
						cantidad: 1500,
						costoCc: 75000
					},
					{
						ingredienteId: 'azucar',
						nombre: 'Azúcar',
						familia: 'peso',
						cantidad: 500,
						costoCc: 25000
					}
				],
				totalCc: 100000,
				faltantes: ['sal']
			},
			{ harina: 2000 }
		);

		expect(falta.items).toEqual([
			{
				ingredienteId: 'azucar',
				nombre: 'Azúcar',
				familia: 'peso',
				cantidad: 500,
				costoCc: 25000
			}
		]);
		expect(falta.totalCc).toBe(25000);
		expect(falta.alcanzan).toEqual(['Harina']);
		expect(falta.faltantes).toEqual(['sal']);
	});

	it('no baja de cero aunque haya más de lo necesario', () => {
		const falta = loQueFaltaComprar(
			{
				items: [
					{
						ingredienteId: 'harina',
						nombre: 'Harina',
						familia: 'peso',
						cantidad: 1500,
						costoCc: 75000
					}
				],
				totalCc: 75000,
				faltantes: []
			},
			{ harina: 2000 }
		);

		expect(falta.items).toEqual([]);
		expect(falta.totalCc).toBe(0);
		expect(falta.alcanzan).toEqual(['Harina']);
	});
});

describe('estaMarcado', () => {
	it('desmarca cuando ahora falta más de lo que había al marcar', () => {
		expect(estaMarcado(1200, 1000)).toBe(false);
	});

	it('sigue marcado si ahora falta igual o menos', () => {
		expect(estaMarcado(800, 1000)).toBe(true);
		expect(estaMarcado(1000, 1000)).toBe(true);
	});

	it('sin cantidad al marcar no está marcado', () => {
		expect(estaMarcado(1000, undefined)).toBe(false);
	});
});
