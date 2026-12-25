import { describe, expect, it } from 'vitest';
import { DIBUJOS, dibujoDeNombre } from './dibujos';

describe('dibujoDeNombre', () => {
	it('elige la primera palabra del nombre que está en la tabla', () => {
		expect(dibujoDeNombre('Galletas de chocolate')).toBe('galleta');
		expect(dibujoDeNombre('PASTEL de zanahoria')).toBe('pastel');
		expect(dibujoDeNombre('Salsa roja')).toBe('chile');
		expect(dibujoDeNombre('Carne con salsa')).toBe('chile');
		expect(dibujoDeNombre('Puré')).toBe('plato');
		expect(dibujoDeNombre('Lomito')).toBe('olla');
	});

	it('ignora tildes, mayúsculas, puntuación y plurales', () => {
		expect(dibujoDeNombre('!!ALFAJORES!!')).toBe('galleta');
		expect(dibujoDeNombre('Panes de ajo')).toBe('pan');
		expect(dibujoDeNombre('Pasteles de crema')).toBe('pastel');
		expect(dibujoDeNombre('Tamales verdes')).toBe('plato');
		expect(dibujoDeNombre('Camarones al ajillo')).toBe('camaron');
		expect(dibujoDeNombre('Café con leche')).toBe('bebida');
		expect(dibujoDeNombre('Crema de zanahoria')).toBe('sopa');
		expect(dibujoDeNombre('Pizzetas')).toBe('queso');
	});

	it('cubre los quince dibujos declarados', () => {
		expect(DIBUJOS).toEqual([
			'galleta',
			'pastel',
			'pan',
			'chile',
			'plato',
			'sopa',
			'hamburguesa',
			'pizza',
			'pescado',
			'camaron',
			'helado',
			'bebida',
			'zanahoria',
			'queso',
			'olla'
		]);
	});
});
