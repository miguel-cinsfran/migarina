import { describe, expect, it } from 'vitest';
import { aCc, aCentavos } from './dinero';
import { gananciaDePresentacionCc, nombreDeLinea, piezasDeLinea } from './presentaciones';

describe('presentaciones de una línea', () => {
	it('cuenta las piezas de la presentación o una por pieza suelta', () => {
		expect(
			piezasDeLinea({ cantidad: 2, presentacion: { id: 'docena', nombre: 'Docena', piezas: 12 } })
		).toBe(24);
		expect(piezasDeLinea({ cantidad: 3 })).toBe(3);
	});

	it('nombra la receta sola o con su presentación', () => {
		expect(nombreDeLinea({ nombre: 'Galletas' })).toBe('Galletas');
		expect(
			nombreDeLinea({
				nombre: 'Galletas',
				presentacion: { id: 'docena', nombre: 'Docena', piezas: 12 }
			})
		).toBe('Galletas, Docena');
	});

	it('saca la ganancia de las centésimas de centavo sin redondear el costo a centavos', () => {
		const porPiezaCc = 236050;
		const precioCentavos = 38000;
		const piezas = 12;
		const conCostoRedondeado = aCc(precioCentavos) - aCc(aCentavos(porPiezaCc)) * piezas;
		expect(conCostoRedondeado).toBe(966800);
		expect(gananciaDePresentacionCc(precioCentavos, porPiezaCc, piezas)).toBe(967400);
	});
});
