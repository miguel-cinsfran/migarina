import { afterEach, describe, expect, it } from 'vitest';
import { consumirMarcaVolver, decidirTransicion, marcarProximaComoVolver } from './transicion';
import { RAICES } from './secciones';

afterEach(() => {
	consumirMarcaVolver();
});

describe('decidirTransicion', () => {
	it('va adelante al entrar en una pantalla interna', () => {
		expect(decidirTransicion('/recetas', '/recetas/galletas/ver', 'link', false)).toBe('adelante');
	});

	it('va atrás con popstate', () => {
		expect(decidirTransicion('/recetas/galletas/ver', '/recetas', 'popstate', false)).toBe('atras');
	});

	it('va atrás con la marca de volver', () => {
		expect(decidirTransicion('/recetas/galletas/ver', '/recetas', 'link', true)).toBe('atras');
	});

	it('no se mueve entre raíces de pestaña', () => {
		for (const origen of RAICES) {
			for (const destino of RAICES) {
				expect(decidirTransicion(origen, destino, 'link', false)).toBe('ninguna');
			}
		}
	});

	it('va adelante si falta el origen o el destino', () => {
		expect(decidirTransicion(null, '/recetas', 'link', false)).toBe('adelante');
		expect(decidirTransicion('/recetas', null, 'link', false)).toBe('adelante');
	});
});

describe('marca de volver', () => {
	it('se consume una sola vez', () => {
		marcarProximaComoVolver();
		expect(consumirMarcaVolver()).toBe(true);
		expect(consumirMarcaVolver()).toBe(false);
	});
});
