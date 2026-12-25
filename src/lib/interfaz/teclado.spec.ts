import { describe, expect, it } from 'vitest';
import { tecladoAbierto } from './teclado';

describe('tecladoAbierto', () => {
	it('da falso con la altura completa', () => {
		expect(tecladoAbierto(860, 860)).toBe(false);
	});

	it('da falso justo en el 75 por ciento', () => {
		expect(tecladoAbierto(645, 860)).toBe(false);
	});

	it('da verdadero debajo del 75 por ciento', () => {
		expect(tecladoAbierto(500, 860)).toBe(true);
	});

	it('da verdadero un píxel debajo del 75 por ciento', () => {
		expect(tecladoAbierto(644, 860)).toBe(true);
	});

	it('da falso sin altura máxima', () => {
		expect(tecladoAbierto(0, 0)).toBe(false);
	});
});
