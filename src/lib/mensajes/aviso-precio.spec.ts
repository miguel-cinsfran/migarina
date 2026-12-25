import { describe, expect, it } from 'vitest';
import type { ImpactoDePrecio } from '$lib/datos/consultas';
import type { Moneda } from '$lib/dominio/tipos';
import { M } from './ui';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };

function impactoBase(cambios: Partial<ImpactoDePrecio>): ImpactoDePrecio {
	return {
		nombre: 'Harina',
		familia: 'peso',
		antes: { precioCentavos: 3000, cantidadBase: 1000 },
		despues: { precioCentavos: 3600, cantidadBase: 1000 },
		porciento: 20,
		recetas: [
			{
				nombre: 'Pan',
				precioAntesCentavos: 400,
				precioDespuesCentavos: 450,
				precioFijo: false,
				gananciaDespuesCc: 26900
			}
		],
		...cambios
	};
}

describe('aviso de precio nuevo', () => {
	it('dice cuánto subió por la misma cantidad y cómo queda la receta', () => {
		expect(M.ingredientes.avisoPrecio(impactoBase({}), moneda)).toBe(
			'Harina subió 20 %: de $30.00 a $36.00 por 1 kilo. ' + 'Pan pasa de $4.00 a $4.50 por pieza.'
		);
	});

	it('dice cuánto bajó por la misma cantidad', () => {
		const aviso = M.ingredientes.avisoPrecio(
			impactoBase({
				despues: { precioCentavos: 2400, cantidadBase: 1000 },
				porciento: -20,
				recetas: [
					{
						nombre: 'Pan',
						precioAntesCentavos: 400,
						precioDespuesCentavos: 350,
						precioFijo: false,
						gananciaDespuesCc: 22900
					}
				]
			}),
			moneda
		);

		expect(aviso).toBe(
			'Harina bajó 20 %: de $30.00 a $24.00 por 1 kilo. ' + 'Pan pasa de $4.00 a $3.50 por pieza.'
		);
	});

	it('muestra las dos cantidades cuando cambia la presentación', () => {
		const aviso = M.ingredientes.avisoPrecio(
			impactoBase({
				despues: { precioCentavos: 3240, cantidadBase: 900 },
				porciento: 20
			}),
			moneda
		);

		expect(aviso).toBe(
			'Harina subió 20 %: de $30.00 por 1 kilo a $32.40 por 900 gramos. ' +
				'Pan pasa de $4.00 a $4.50 por pieza.'
		);
	});

	it('dice que sigue igual cuando el precio por unidad no cambia', () => {
		const aviso = M.ingredientes.avisoPrecio(
			impactoBase({
				despues: { precioCentavos: 2700, cantidadBase: 900 },
				porciento: 0,
				recetas: [
					{
						nombre: 'Pan',
						precioAntesCentavos: 400,
						precioDespuesCentavos: 400,
						precioFijo: false,
						gananciaDespuesCc: 24900
					}
				]
			}),
			moneda
		);

		expect(aviso).toBe('Harina sigue al mismo precio: $27.00 por 900 gramos.');
	});

	it('nombra la receta que cambia y calla la que queda igual', () => {
		const aviso = M.ingredientes.avisoPrecio(
			impactoBase({
				recetas: [
					{
						nombre: 'Galletas',
						precioAntesCentavos: 400,
						precioDespuesCentavos: 400,
						precioFijo: false,
						gananciaDespuesCc: 24900
					},
					{
						nombre: 'Pan',
						precioAntesCentavos: 400,
						precioDespuesCentavos: 450,
						precioFijo: false,
						gananciaDespuesCc: 26900
					}
				]
			}),
			moneda
		);

		expect(aviso).toContain('Pan pasa de $4.00 a $4.50 por pieza.');
		expect(aviso).not.toContain('Galletas');
	});

	it('dice cuánto deja o pierde una receta con precio fijo', () => {
		const conGanancia = M.ingredientes.avisoPrecio(
			impactoBase({
				recetas: [
					{
						nombre: 'Galletas',
						precioAntesCentavos: 3500,
						precioDespuesCentavos: 3500,
						precioFijo: true,
						gananciaDespuesCc: 105556
					}
				]
			}),
			moneda
		);
		expect(conGanancia).toContain('Galletas sigue a $35.00 y ahora deja $10.56 por pieza.');

		const conPerdida = M.ingredientes.avisoPrecio(
			impactoBase({
				recetas: [
					{
						nombre: 'Galletas',
						precioAntesCentavos: 3500,
						precioDespuesCentavos: 3500,
						precioFijo: true,
						gananciaDespuesCc: -12000
					}
				]
			}),
			moneda
		);
		expect(conPerdida).toContain('Galletas se vende a $35.00 y pierde $1.20 por pieza.');
	});

	it('dice que no deja ganancia cuando el cambio redondea a cero centavos', () => {
		for (const gananciaDespuesCc of [40, -40]) {
			const aviso = M.ingredientes.avisoPrecio(
				impactoBase({
					recetas: [
						{
							nombre: 'Galletas',
							precioAntesCentavos: 3500,
							precioDespuesCentavos: 3500,
							precioFijo: true,
							gananciaDespuesCc
						}
					]
				}),
				moneda
			);
			expect(aviso).toContain('Galletas sigue a $35.00 y no deja ganancia.');
		}
	});

	it('usa la unidad en singular con cantidad uno', () => {
		const aviso = M.ingredientes.avisoPrecio(
			impactoBase({
				nombre: 'Huevo',
				familia: 'conteo',
				antes: { precioCentavos: 500, cantidadBase: 1 },
				despues: { precioCentavos: 600, cantidadBase: 1 },
				recetas: []
			}),
			moneda
		);

		expect(aviso).toBe('Huevo subió 20 %: de $5.00 a $6.00 por 1 unidad.');
	});
});
