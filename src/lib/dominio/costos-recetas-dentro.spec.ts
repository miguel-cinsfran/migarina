import { describe, expect, it } from 'vitest';
import { costoDeLinea, costoDeTanda } from './costos';
import type { Ingrediente } from './tipos';

const betun: Ingrediente = {
	id: 'betun',
	nombre: 'Betún',
	familia: 'peso',
	cantidadBase: 1200,
	precioCentavos: 0,
	costoCc: 1800037
};

describe('costo de una receta usada como ingrediente', () => {
	it('usa el costo exacto en centésimas de centavo en lugar del precio en centavos', () => {
		expect(costoDeLinea(betun, { ingredienteId: 'betun', cantidad: 300, unidad: 'g' })).toBe(
			450009
		);
	});

	it('no pierde precisión al pasar por centavos', () => {
		const crema: Ingrediente = {
			id: 'crema',
			nombre: 'Crema',
			familia: 'peso',
			cantidadBase: 3,
			precioCentavos: 100,
			costoCc: 10001
		};
		expect(costoDeLinea(crema, { ingredienteId: 'crema', cantidad: 1, unidad: 'g' })).toBe(3334);
		expect(
			costoDeTanda(
				[{ ingredienteId: 'crema', cantidad: 1, unidad: 'g' }],
				new Map([['crema', crema]])
			)
		).toEqual({ totalCc: 3334, faltantes: [] });
	});
});
