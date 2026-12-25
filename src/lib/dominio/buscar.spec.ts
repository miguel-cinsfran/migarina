import { describe, expect, it } from 'vitest';
import { coincide, mismoNombre } from './buscar';

describe('coincide', () => {
	it('ignora tildes y mayúsculas', () => {
		expect(coincide('Azúcar morena', 'azucar')).toBe(true);
		expect(coincide('Pan de muerto', 'PAN')).toBe(true);
		expect(coincide('Café', 'café')).toBe(true);
	});

	it('la consulta vacía coincide con todo', () => {
		expect(coincide('Harina', '')).toBe(true);
		expect(coincide('Harina', '   ')).toBe(true);
	});

	it('quita espacios de los extremos', () => {
		expect(coincide('  Azúcar morena  ', '  azucar  ')).toBe(true);
		expect(coincide('Harina', '  har  ')).toBe(true);
	});

	it('no coincide cuando el nombre no contiene la consulta', () => {
		expect(coincide('Azúcar morena', 'harina')).toBe(false);
		expect(coincide('Pan de muerto', 'pan integral')).toBe(false);
	});
});

describe('mismoNombre', () => {
	it('ignora mayúsculas, tildes, espacios repetidos y de los extremos', () => {
		expect(mismoNombre('Zanahoria', 'zanahoria')).toBe(true);
		expect(mismoNombre('Ácido cítrico', 'acido   citrico')).toBe(true);
		expect(mismoNombre('  Harina   integral ', 'harina integral')).toBe(true);
		expect(mismoNombre('Pan', 'Pan de muerto')).toBe(false);
	});
});
