import { describe, expect, it } from 'vitest';
import { aUnidadBase, familiaDe } from './unidades';

describe('unidades', () => {
	it('identifica la familia de cada unidad', () => {
		expect(familiaDe('kg')).toBe('peso');
		expect(familiaDe('ml')).toBe('volumen');
		expect(familiaDe('docena')).toBe('conteo');
	});

	it('convierte a la unidad base', () => {
		expect(aUnidadBase(1, 'kg')).toBe(1000);
		expect(aUnidadBase(1, 'docena')).toBe(12);
		expect(aUnidadBase(7, 'ml')).toBe(7);
	});

	it('las unidades de cocina no tienen familia fija', () => {
		expect(familiaDe('taza')).toBeNull();
		expect(familiaDe('cucharada')).toBeNull();
		expect(familiaDe('cucharadita')).toBeNull();
	});
});
