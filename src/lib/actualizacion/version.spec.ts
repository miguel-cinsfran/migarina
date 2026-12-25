import { describe, expect, it } from 'vitest';
import { esMasNueva } from './version';

describe('esMasNueva', () => {
	it('compara tres números sin confundir la decena con el dígito', () => {
		const fila: [string, string, boolean][] = [
			['0.10.0', '0.9.9', true],
			['1.0.0', '0.9.9', true],
			['0.9.10', '0.9.9', true],
			['1.0.1', '1.0.0', true],
			['1.2.3', '1.2.3', false],
			['0.9.9', '0.10.0', false],
			['1.0.0', '1.0.1', false],
			['1.0.0', '1.1.0', false],
			['1.0.0', '2.0.0', false]
		];
		for (const [candidata, instalada, esperado] of fila) {
			expect(esMasNueva(candidata, instalada), `${candidata} contra ${instalada}`).toBe(esperado);
		}
	});

	it('nunca dice que es más nueva un texto sin la forma 1.2.3', () => {
		const textos = ['', 'v1.2.3', '1.2', '1.2.3.4', '1.2.x', '1.2.3-rc1', ' 1.2.3', '1.2.3 '];
		for (const texto of textos) {
			expect(esMasNueva(texto, '0.8.0'), texto).toBe(false);
			expect(esMasNueva('1.2.3', texto), texto).toBe(false);
		}
	});
});
