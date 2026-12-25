import { describe, expect, it } from 'vitest';
import { MONEDAS, nombreDeMoneda, nombreEnPluralDeMoneda } from './monedas';

describe('monedas', () => {
	it('nombra las monedas conocidas', () => {
		expect(nombreDeMoneda(MONEDAS.MXN.codigo)).toBe('Peso mexicano');
		expect(nombreDeMoneda(MONEDAS.PYG.codigo)).toBe('Guaraní');
	});

	it('devuelve el código de una moneda desconocida', () => {
		expect(nombreDeMoneda('ABC')).toBe('ABC');
	});

	it('nombra las monedas conocidas en plural dentro de una frase', () => {
		expect(nombreEnPluralDeMoneda(MONEDAS.MXN.codigo)).toBe('pesos mexicanos');
		expect(nombreEnPluralDeMoneda(MONEDAS.PYG.codigo)).toBe('guaraníes');
	});

	it('devuelve el código de una moneda desconocida en plural', () => {
		expect(nombreEnPluralDeMoneda('ABC')).toBe('ABC');
	});

	it('define cero decimales para el guaraní', () => {
		expect(MONEDAS.PYG.decimales).toBe(0);
	});
});
