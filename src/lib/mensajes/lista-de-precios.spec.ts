import { describe, expect, it } from 'vitest';
import type { Moneda } from '$lib/dominio/tipos';
import { M } from './ui';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };

describe('textos de la lista de precios', () => {
	it('arma el texto para compartir con las recetas y las mercancías en su orden', () => {
		expect(
			M.listaDePrecios.textoParaCompartir(
				{
					recetas: [{ nombre: 'Galletas', precioCentavos: 2350 }],
					mercancias: [{ nombre: 'Platos', precioCentavos: 2550 }]
				},
				moneda
			)
		).toBe('Lista de precios\nGalletas: $23.50 por pieza\nPlatos: $25.50 por unidad');
	});

	it('pone las presentaciones debajo de cada receta', () => {
		expect(
			M.listaDePrecios.textoParaCompartir(
				{
					recetas: [
						{
							nombre: 'Galletas',
							precioCentavos: 2350,
							presentaciones: [
								{ nombre: 'Docena', precioCentavos: 38000 },
								{ nombre: 'Caja', precioCentavos: 72000 }
							]
						}
					],
					mercancias: [{ nombre: 'Platos', precioCentavos: 2550 }]
				},
				moneda
			)
		).toBe(
			'Lista de precios\nGalletas: $23.50 por pieza\nGalletas, Docena: $380.00\nGalletas, Caja: $720.00\nPlatos: $25.50 por unidad'
		);
	});

	it('saca solo las presentaciones cuando la receta no tiene precio por pieza', () => {
		expect(
			M.listaDePrecios.textoParaCompartir(
				{
					recetas: [
						{
							nombre: 'Galletas',
							precioCentavos: null,
							presentaciones: [{ nombre: 'Docena', precioCentavos: 38000 }]
						}
					],
					mercancias: []
				},
				moneda
			)
		).toBe('Lista de precios\nGalletas, Docena: $380.00');
	});

	it('pone el nombre del negocio en el primer renglón', () => {
		expect(
			M.listaDePrecios.textoParaCompartir(
				{
					recetas: [{ nombre: 'Galletas', precioCentavos: 2350 }],
					mercancias: [{ nombre: 'Platos', precioCentavos: 2550 }]
				},
				moneda,
				'Dulces Abril'
			)
		).toBe(
			'Lista de precios de Dulces Abril\nGalletas: $23.50 por pieza\nPlatos: $25.50 por unidad'
		);
	});
});
