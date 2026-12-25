import { describe, expect, it } from 'vitest';
import { escalarCantidad, escalarLineas, factorDeTandas, piezasEscaladas } from './tandas';

describe('escalarCantidad', () => {
	it('deja 3 huevos a la mitad en 1,5', () => {
		expect(escalarCantidad(3, 'u', 0.5)).toBe(1.5);
	});

	it('no baja 1 huevo a la mitad de 0,5', () => {
		expect(escalarCantidad(1, 'u', 0.5)).toBe(0.5);
	});

	it('deja 250 g a la mitad en 125', () => {
		expect(escalarCantidad(250, 'g', 0.5)).toBe(125);
	});

	it('redondea 5 g a la mitad a 3', () => {
		expect(escalarCantidad(5, 'g', 0.5)).toBe(3);
	});

	it('no baja 1 g a la mitad de 1', () => {
		expect(escalarCantidad(1, 'g', 0.5)).toBe(1);
	});

	it('duplica 0,75 kg a 1,5', () => {
		expect(escalarCantidad(0.75, 'kg', 2)).toBe(1.5);
	});

	it('redondea el medio huevo más cercano hacia arriba', () => {
		expect(escalarCantidad(2, 'u', 0.5)).toBe(1);
	});

	it('duplica las unidades sin decimales de más', () => {
		expect(escalarCantidad(3, 'u', 2)).toBe(6);
	});

	it('escala los mililitros como los gramos', () => {
		expect(escalarCantidad(200, 'ml', 0.5)).toBe(100);
	});

	it('no baja 1 ml a la mitad de 1', () => {
		expect(escalarCantidad(1, 'ml', 0.5)).toBe(1);
	});

	it('redondea los kilos a dos decimales', () => {
		expect(escalarCantidad(1, 'kg', 0.5)).toBe(0.5);
		expect(escalarCantidad(0.333, 'kg', 1)).toBe(0.33);
	});

	it('redondea los litros a dos decimales', () => {
		expect(escalarCantidad(1, 'l', 0.5)).toBe(0.5);
		expect(escalarCantidad(0.335, 'l', 2)).toBe(0.67);
	});

	it('redondea la docena a dos decimales', () => {
		expect(escalarCantidad(1, 'docena', 0.5)).toBe(0.5);
		expect(escalarCantidad(2, 'docena', 2)).toBe(4);
	});

	it('devuelve cero si la cantidad es cero', () => {
		expect(escalarCantidad(0, 'g', 2)).toBe(0);
		expect(escalarCantidad(0, 'u', 0.5)).toBe(0);
	});

	it('escala las unidades de cocina a dos decimales sin mínimo', () => {
		expect(escalarCantidad(0.25, 'taza', 0.5)).toBe(0.13);
		expect(escalarCantidad(0.5, 'cucharada', 0.5)).toBe(0.25);
		expect(escalarCantidad(2.5, 'taza', 2)).toBe(5);
	});
});

describe('piezasEscaladas', () => {
	it('deja 25 piezas a la mitad en 12', () => {
		expect(piezasEscaladas(25, 0.5)).toBe(12);
	});

	it('no promete la pieza que no sale', () => {
		expect(piezasEscaladas(24, 1)).toBe(24);
		expect(piezasEscaladas(24, 2)).toBe(48);
		expect(piezasEscaladas(7, 0.5)).toBe(3);
	});

	it('devuelve cero sin piezas', () => {
		expect(piezasEscaladas(0, 2)).toBe(0);
	});
});

describe('factorDeTandas', () => {
	it('usa media, una o el doble sin mirar el texto libre', () => {
		expect(factorDeTandas('0.5', '')).toBe(0.5);
		expect(factorDeTandas('1', '')).toBe(1);
		expect(factorDeTandas('2', '')).toBe(2);
	});

	it('lee la cantidad libre con punto o coma', () => {
		expect(factorDeTandas('otra', '3')).toBe(3);
		expect(factorDeTandas('otra', '3,5')).toBe(3.5);
		expect(factorDeTandas('otra', '0,25')).toBe(0.25);
	});

	it('no da factor con texto vacío o que no es número', () => {
		expect(factorDeTandas('otra', '')).toBeNull();
		expect(factorDeTandas('otra', 'abc')).toBeNull();
	});
});

describe('escalarLineas', () => {
	it('escala cada línea con su unidad y conserva el resto', () => {
		const lineas = [
			{ id: 'h', nombre: 'Huevos', cantidad: 3, unidad: 'u' as const },
			{ id: 'a', nombre: 'Harina', cantidad: 250, unidad: 'g' as const }
		];
		expect(escalarLineas(lineas, 0.5)).toEqual([
			{ id: 'h', nombre: 'Huevos', cantidad: 1.5, unidad: 'u' },
			{ id: 'a', nombre: 'Harina', cantidad: 125, unidad: 'g' }
		]);
	});

	it('deja la tanda entera igual y el doble duplica', () => {
		const lineas = [{ id: 'h', nombre: 'Huevos', cantidad: 3, unidad: 'u' as const }];
		expect(escalarLineas(lineas, 1)).toEqual([
			{ id: 'h', nombre: 'Huevos', cantidad: 3, unidad: 'u' }
		]);
		expect(escalarLineas(lineas, 2)).toEqual([
			{ id: 'h', nombre: 'Huevos', cantidad: 6, unidad: 'u' }
		]);
	});
});
