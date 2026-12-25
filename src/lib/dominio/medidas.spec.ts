import { describe, expect, it } from 'vitest';
import { MEDIDAS_DE_FABRICA, cantidadEnBase, pesoPropuestoDeTaza, unidadesPara } from './medidas';
import type { Ingrediente, Medidas } from './tipos';

const harina: Ingrediente = {
	id: 'harina',
	nombre: 'Harina',
	familia: 'peso',
	cantidadBase: 1000,
	precioCentavos: 50000,
	gramosPorTaza: 120
};
const leche: Ingrediente = {
	id: 'leche',
	nombre: 'Leche',
	familia: 'volumen',
	cantidadBase: 1000,
	precioCentavos: 20000
};
const huevos: Ingrediente = {
	id: 'huevos',
	nombre: 'Huevos',
	familia: 'conteo',
	cantidadBase: 12,
	precioCentavos: 60000
};

describe('MEDIDAS_DE_FABRICA', () => {
	it('trae los valores de fábrica', () => {
		expect(MEDIDAS_DE_FABRICA).toEqual({
			tazaMl: 240,
			cucharadaMl: 15,
			cucharaditaMl: 5,
			uso: 'ambas'
		});
	});
});

describe('cantidadEnBase', () => {
	it('convierte tazas, cucharadas y cucharaditas de un ingrediente por peso', () => {
		expect(cantidadEnBase(2.5, 'taza', harina, MEDIDAS_DE_FABRICA)).toBe(300);
		expect(cantidadEnBase(1, 'cucharada', harina, MEDIDAS_DE_FABRICA)).toBe(7.5);
		expect(cantidadEnBase(1, 'cucharadita', harina, MEDIDAS_DE_FABRICA)).toBe(2.5);
	});

	it('convierte medidas de cocina de un ingrediente por volumen', () => {
		expect(cantidadEnBase(2, 'taza', leche, MEDIDAS_DE_FABRICA)).toBe(480);
		expect(cantidadEnBase(3, 'cucharada', leche, MEDIDAS_DE_FABRICA)).toBe(45);
	});

	it('usa las medidas de los ajustes', () => {
		const medidas: Medidas = { ...MEDIDAS_DE_FABRICA, tazaMl: 250 };
		expect(cantidadEnBase(2, 'taza', leche, medidas)).toBe(500);
		expect(cantidadEnBase(2.5, 'taza', harina, medidas)).toBe(300);
		expect(cantidadEnBase(1, 'cucharada', harina, medidas)).toBe(7.2);
	});

	it('da null sin peso de taza o en un ingrediente por unidad', () => {
		const sinPeso = { ...harina, gramosPorTaza: undefined };
		expect(cantidadEnBase(2, 'taza', sinPeso, MEDIDAS_DE_FABRICA)).toBeNull();
		expect(cantidadEnBase(1, 'taza', huevos, MEDIDAS_DE_FABRICA)).toBeNull();
	});

	it('mantiene las unidades de hoy y rechaza las de otra familia', () => {
		expect(cantidadEnBase(1, 'kg', harina, MEDIDAS_DE_FABRICA)).toBe(1000);
		expect(cantidadEnBase(1, 'docena', huevos, MEDIDAS_DE_FABRICA)).toBe(12);
		expect(cantidadEnBase(200, 'ml', harina, MEDIDAS_DE_FABRICA)).toBeNull();
	});
});

describe('unidadesPara', () => {
	it('ofrece las de hoy y las de cocina según el uso', () => {
		expect(unidadesPara('peso', 'gramos')).toEqual(['g', 'kg']);
		expect(unidadesPara('peso', 'tazas')).toEqual(['taza', 'cucharada', 'cucharadita']);
		expect(unidadesPara('peso', 'ambas')).toEqual(['g', 'kg', 'taza', 'cucharada', 'cucharadita']);
		expect(unidadesPara('volumen', 'ambas')).toEqual([
			'ml',
			'l',
			'taza',
			'cucharada',
			'cucharadita'
		]);
	});

	it('por unidad ofrece siempre las de hoy', () => {
		expect(unidadesPara('conteo', 'gramos')).toEqual(['u', 'docena']);
		expect(unidadesPara('conteo', 'tazas')).toEqual(['u', 'docena']);
		expect(unidadesPara('conteo', 'ambas')).toEqual(['u', 'docena']);
	});
});

describe('pesoPropuestoDeTaza', () => {
	it('propone el peso conocido sin mirar mayúsculas, tildes ni espacios', () => {
		expect(pesoPropuestoDeTaza('Harina')).toBe(120);
		expect(pesoPropuestoDeTaza('  AZÚCAR  MORENA  ')).toBe(213);
		expect(pesoPropuestoDeTaza('azucar glass')).toBe(113);
		expect(pesoPropuestoDeTaza('Cacao')).toBe(84);
	});

	it('gana el nombre exacto y si no el conocido más largo con el que empieza', () => {
		expect(pesoPropuestoDeTaza('Harina de trigo')).toBe(120);
		expect(pesoPropuestoDeTaza('Azúcar morena marca X')).toBe(213);
		expect(pesoPropuestoDeTaza('Harina marca X')).toBe(120);
	});

	it('devuelve null para un nombre desconocido', () => {
		expect(pesoPropuestoDeTaza('Quinua')).toBeNull();
	});
});
