import { describe, expect, it } from 'vitest';
import { MEDIDAS_DE_FABRICA } from './medidas';
import { necesidadesDeCompra, tandasParaPiezas } from './mercado';
import type { Ingrediente, Medidas } from './tipos';

const harina: Ingrediente = {
	id: 'harina',
	nombre: 'Harina',
	familia: 'peso',
	cantidadBase: 1000,
	precioCentavos: 3000
};
const huevos: Ingrediente = {
	id: 'huevos',
	nombre: 'Huevos',
	familia: 'conteo',
	cantidadBase: 12,
	precioCentavos: 6000
};

const lineasDePan = [
	{ ingredienteId: 'harina', cantidad: 500, unidad: 'g' as const },
	{ ingredienteId: 'huevos', cantidad: 2, unidad: 'u' as const }
];

describe('tandasParaPiezas', () => {
	it('redondea hacia arriba a media tanda', () => {
		expect(tandasParaPiezas(12, 24)).toBe(0.5);
		expect(tandasParaPiezas(1, 24)).toBe(0.5);
		expect(tandasParaPiezas(24, 24)).toBe(1);
		expect(tandasParaPiezas(25, 24)).toBe(1.5);
		expect(tandasParaPiezas(49, 24)).toBe(2.5);
	});

	it('devuelve la cuenta exacta cuando las piezas llenan medias tandas justas', () => {
		expect(tandasParaPiezas(20, 10)).toBe(2);
		expect(tandasParaPiezas(10, 10)).toBe(1);
		expect(tandasParaPiezas(15, 10)).toBe(1.5);
	});

	it('devuelve cero sin piezas o sin rendimiento', () => {
		expect(tandasParaPiezas(0, 10)).toBe(0);
		expect(tandasParaPiezas(10, 0)).toBe(0);
		expect(tandasParaPiezas(10, -4)).toBe(0);
	});
});

describe('necesidadesDeCompra', () => {
	it('suma 2.5 tandas de pan con su costo', () => {
		const ingredientes = new Map([
			['harina', harina],
			['huevos', huevos]
		]);
		const resultado = necesidadesDeCompra([{ lineas: lineasDePan, tandas: 2.5 }], ingredientes);

		expect(resultado.items).toEqual([
			{
				ingredienteId: 'harina',
				nombre: 'Harina',
				familia: 'peso',
				cantidad: 1250,
				costoCc: 375000
			},
			{
				ingredienteId: 'huevos',
				nombre: 'Huevos',
				familia: 'conteo',
				cantidad: 5,
				costoCc: 250000
			}
		]);
		expect(resultado.totalCc).toBe(625000);
		expect(resultado.faltantes).toEqual([]);
	});

	it('devuelve vacio con cero tandas', () => {
		const ingredientes = new Map([
			['harina', harina],
			['huevos', huevos]
		]);
		expect(necesidadesDeCompra([{ lineas: lineasDePan, tandas: 0 }], ingredientes)).toEqual({
			items: [],
			totalCc: 0,
			faltantes: []
		});
		expect(necesidadesDeCompra([], ingredientes)).toEqual({
			items: [],
			totalCc: 0,
			faltantes: []
		});
	});

	it('ordena por nombre y acumula dos recetas', () => {
		const ingredientes = new Map([
			['harina', harina],
			['huevos', huevos]
		]);
		const resultado = necesidadesDeCompra(
			[
				{ lineas: lineasDePan, tandas: 1 },
				{ lineas: [{ ingredienteId: 'harina', cantidad: 1, unidad: 'kg' }], tandas: 1 }
			],
			ingredientes
		);

		expect(resultado.items.map((item) => item.nombre)).toEqual(['Harina', 'Huevos']);
		expect(resultado.items[0]).toMatchObject({ cantidad: 1500, costoCc: 450000 });
		expect(resultado.totalCc).toBe(550000);
	});

	it('calcula el costo sobre el total y no suma redondeos por linea', () => {
		const sal: Ingrediente = {
			id: 'sal',
			nombre: 'Sal',
			familia: 'peso',
			cantidadBase: 200,
			precioCentavos: 1
		};
		const ingredientes = new Map([['sal', sal]]);
		const resultado = necesidadesDeCompra(
			[
				{
					lineas: [
						{ ingredienteId: 'sal', cantidad: 1, unidad: 'g' },
						{ ingredienteId: 'sal', cantidad: 1, unidad: 'g' }
					],
					tandas: 1
				}
			],
			ingredientes
		);

		expect(resultado.items).toEqual([
			{ ingredienteId: 'sal', nombre: 'Sal', familia: 'peso', cantidad: 2, costoCc: 1 }
		]);
		expect(resultado.totalCc).toBe(1);
	});

	it('convierte kilos a gramos antes de sumar', () => {
		const ingredientes = new Map([['harina', harina]]);
		const resultado = necesidadesDeCompra(
			[{ lineas: [{ ingredienteId: 'harina', cantidad: 1, unidad: 'kg' }], tandas: 1 }],
			ingredientes
		);

		expect(resultado.items[0]).toMatchObject({ cantidad: 1000, costoCc: 300000 });
	});

	it('lleva a faltantes el ingrediente ausente una sola vez', () => {
		const ingredientes = new Map([['harina', harina]]);
		const resultado = necesidadesDeCompra(
			[
				{
					lineas: [
						{ ingredienteId: 'harina', cantidad: 500, unidad: 'g' },
						{ ingredienteId: 'desconocido', cantidad: 2, unidad: 'u' },
						{ ingredienteId: 'desconocido', cantidad: 3, unidad: 'u' }
					],
					tandas: 1
				}
			],
			ingredientes
		);

		expect(resultado.faltantes).toEqual(['desconocido']);
		expect(resultado.items).toHaveLength(1);
		expect(resultado.totalCc).toBe(150000);
	});

	it('junta gramos y tazas del mismo ingrediente en gramos', () => {
		const conPeso: Ingrediente = { ...harina, gramosPorTaza: 120 };
		const resultado = necesidadesDeCompra(
			[
				{
					lineas: [
						{ ingredienteId: 'harina', cantidad: 300, unidad: 'g' },
						{ ingredienteId: 'harina', cantidad: 2.5, unidad: 'taza' }
					],
					tandas: 1
				}
			],
			new Map([['harina', conPeso]])
		);

		expect(resultado.items).toEqual([
			{ ingredienteId: 'harina', nombre: 'Harina', familia: 'peso', cantidad: 600, costoCc: 180000 }
		]);
		expect(resultado.faltantes).toEqual([]);
	});

	it('lleva a faltantes una línea sin peso de taza o de otra familia', () => {
		const resultado = necesidadesDeCompra(
			[
				{
					lineas: [
						{ ingredienteId: 'harina', cantidad: 2, unidad: 'taza' },
						{ ingredienteId: 'huevos', cantidad: 1, unidad: 'taza' },
						{ ingredienteId: 'harina', cantidad: 300, unidad: 'g' }
					],
					tandas: 1
				}
			],
			new Map([
				['harina', harina],
				['huevos', huevos]
			])
		);

		expect(resultado.faltantes).toEqual(['harina', 'huevos']);
		expect(resultado.items).toEqual([
			{ ingredienteId: 'harina', nombre: 'Harina', familia: 'peso', cantidad: 300, costoCc: 90000 }
		]);
	});

	it('usa las medidas recibidas para la lista', () => {
		const leche: Ingrediente = {
			id: 'leche',
			nombre: 'Leche',
			familia: 'volumen',
			cantidadBase: 1000,
			precioCentavos: 2000
		};
		const medidas: Medidas = { ...MEDIDAS_DE_FABRICA, tazaMl: 250 };
		const resultado = necesidadesDeCompra(
			[{ lineas: [{ ingredienteId: 'leche', cantidad: 2, unidad: 'taza' }], tandas: 1 }],
			new Map([['leche', leche]]),
			medidas
		);

		expect(resultado.items[0]).toMatchObject({ cantidad: 500, costoCc: 100000 });
	});
});
