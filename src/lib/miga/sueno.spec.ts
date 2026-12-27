import { beforeEach, describe, expect, it } from 'vitest';
import { recordarSueno, suenoAlEntrar } from './sueno';

const mediodia = new Date(2026, 11, 23, 12, 0).getTime();
const noche = new Date(2026, 11, 23, 23, 0).getTime();

beforeEach(() => {
	recordarSueno('despierta');
});

describe('sueño compartido de Miga', () => {
	it('de noche devuelve el sueño recordado', () => {
		expect(suenoAlEntrar(noche)).toBe('despierta');
		recordarSueno('acostada');
		expect(suenoAlEntrar(noche)).toBe('acostada');
	});

	it('de día siempre despierta y olvida lo recordado', () => {
		recordarSueno('dormida');
		expect(suenoAlEntrar(mediodia)).toBe('despierta');
		expect(suenoAlEntrar(noche)).toBe('despierta');
	});
});
