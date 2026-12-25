import { describe, expect, it } from 'vitest';
import { decidirAccionAtras, esRutaDePestana, PLAZO_DOBLE_ATRAS_MS } from './atras-telefono';

describe('decidirAccionAtras', () => {
	it('en Inicio sin armar pide armar el doble atrás', () => {
		expect(decidirAccionAtras(true, true, false, false)).toEqual({ tipo: 'armar-doble-atras' });
	});

	it('en Inicio armado pide minimizar', () => {
		expect(decidirAccionAtras(true, true, true, false)).toEqual({ tipo: 'minimizar' });
	});

	it('en otra pestaña va a Inicio', () => {
		expect(decidirAccionAtras(true, false, false, false)).toEqual({ tipo: 'ir-a-inicio' });
	});

	it('fuera de pestañas con manejador vuelve a la pantalla', () => {
		expect(decidirAccionAtras(false, false, false, true)).toEqual({ tipo: 'volver-pantalla' });
	});

	it('fuera de pestañas sin manejador sigue lineal', () => {
		expect(decidirAccionAtras(false, false, false, false)).toEqual({ tipo: 'atras-lineal' });
	});

	it('el plazo del doble atrás es de dos segundos', () => {
		expect(PLAZO_DOBLE_ATRAS_MS).toBe(2000);
	});
});

describe('esRutaDePestana', () => {
	it('acepta las cinco pestañas', () => {
		expect(esRutaDePestana('/')).toBe(true);
		expect(esRutaDePestana('/pedidos')).toBe(true);
		expect(esRutaDePestana('/recetas')).toBe(true);
		expect(esRutaDePestana('/compras')).toBe(true);
		expect(esRutaDePestana('/ajustes')).toBe(true);
	});

	it('rechaza detalle, parecida y otra sección', () => {
		expect(esRutaDePestana('/recetas/abc')).toBe(false);
		expect(esRutaDePestana('/mercado')).toBe(false);
		expect(esRutaDePestana('/clientes')).toBe(false);
	});
});
