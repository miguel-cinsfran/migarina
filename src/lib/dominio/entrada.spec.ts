import { describe, expect, it } from 'vitest';
import {
	interpretarCantidad,
	interpretarEntero,
	interpretarMonto,
	interpretarPorcentaje
} from './entrada';

describe('interpretarMonto', () => {
	it.each([
		['550', 55000],
		['12,50', 1250],
		['12.5', 1250],
		['12,505', 1250500],
		['1,500', 150000],
		['1,500.50', 150050],
		['1,234,567', 123456700],
		['0', 0],
		['  8  ', 800]
	])('interpreta %s como %s centavos', (texto, esperado) => {
		expect(interpretarMonto(texto, 2)).toBe(esperado);
	});

	it.each(['', 'abc', '-5', '1 000', '1,50,000', '1,5000,2', '1.500,50'])('rechaza %s', (texto) => {
		expect(interpretarMonto(texto, 2)).toBeNull();
	});

	it('en una moneda sin decimales acepta los puntos de miles', () => {
		expect(interpretarMonto('1.500', 0)).toBe(1500);
		expect(interpretarMonto('1.234.567', 0)).toBe(1234567);
		expect(interpretarMonto('1.500', 2)).toBeNull();
	});
});

describe('interpretarCantidad', () => {
	it.each([
		['1,5', 1.5],
		['1.5', 1.5],
		['500', 500]
	])('interpreta %s como %s', (texto, esperado) => {
		expect(interpretarCantidad(texto)).toBe(esperado);
	});

	it('rechaza cero', () => {
		expect(interpretarCantidad('0')).toBeNull();
	});
});

describe('interpretarEntero', () => {
	it.each([
		['3', 3],
		[' 12 ', 12]
	])('interpreta %s como %s', (texto, esperado) => {
		expect(interpretarEntero(texto)).toBe(esperado);
	});

	it.each(['0', '', '2.5', '-1', '1e3', '99999999999999999999'])('rechaza %s', (texto) => {
		expect(interpretarEntero(texto)).toBeNull();
	});
});

describe('interpretarPorcentaje', () => {
	it.each([
		['0', 0],
		['12,5', 12.5],
		['50', 50]
	])('interpreta %s como %s', (texto, esperado) => {
		expect(interpretarPorcentaje(texto)).toBe(esperado);
	});

	it.each(['', '-3', 'abc'])('rechaza %s', (texto) => {
		expect(interpretarPorcentaje(texto)).toBeNull();
	});
});

describe('coma de miles en todas las lecturas', () => {
	it.each([
		['1,500', 1500, 1500, 1500, 150000],
		['12,505', 12505, 12505, 12505, 1250500],
		['1,500.50', 1500.5, 1500.5, null, 150050],
		['1,234,567', 1234567, 1234567, 1234567, 123456700],
		['1,5', 1.5, 1.5, null, 150],
		['12,50', 12.5, 12.5, null, 1250],
		['0,125', 0.125, 0.125, null, null],
		['1234,5', 1234.5, 1234.5, null, 123450],
		['1.500', 1.5, 1.5, null, null]
	])(
		'lee %s como cantidad %s, porcentaje %s, entero %s y centavos %s',
		(texto, cantidad, porcentaje, entero, centavos) => {
			expect(interpretarCantidad(texto)).toBe(cantidad);
			expect(interpretarPorcentaje(texto)).toBe(porcentaje);
			expect(interpretarEntero(texto)).toBe(entero);
			expect(interpretarMonto(texto, 2)).toBe(centavos);
		}
	);

	it.each(['1,50,000', '1,5000,2', '1.500,50', '1 000'])('rechaza %s en todas', (texto) => {
		expect(interpretarCantidad(texto)).toBeNull();
		expect(interpretarPorcentaje(texto)).toBeNull();
		expect(interpretarEntero(texto)).toBeNull();
		expect(interpretarMonto(texto, 2)).toBeNull();
		expect(interpretarMonto(texto, 0)).toBeNull();
	});
});
