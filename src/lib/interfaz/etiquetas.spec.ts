import { describe, expect, it } from 'vitest';
import { etiquetaDeAspecto } from './etiquetas';

describe('etiquetaDeAspecto', () => {
	it.each([
		['sistema', 'Según el teléfono'],
		['claro', 'Claro'],
		['oscuro', 'Oscuro'],
		['contraste', 'Alto contraste']
	] as const)('devuelve %s como %s', (preferencia, esperado) => {
		expect(etiquetaDeAspecto(preferencia)).toBe(esperado);
	});
});
