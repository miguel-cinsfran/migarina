import { describe, expect, it } from 'vitest';
import { unidadBaseDe } from './unidades';

describe('unidadBaseDe', () => {
	it.each([
		['peso', 'gramos'],
		['volumen', 'mililitros'],
		['conteo', 'unidades']
	] as const)('devuelve %s como %s', (familia, esperado) => {
		expect(unidadBaseDe(familia)).toBe(esperado);
	});
});
