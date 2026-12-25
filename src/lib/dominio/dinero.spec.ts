import { afterEach, describe, expect, it, vi } from 'vitest';
import { aCc, aCentavos, formatear, redondearArribaAMultiplo } from './dinero';

describe('dinero', () => {
	it('convierte entre centavos y centésimas de centavo', () => {
		expect(aCc(123)).toBe(12300);
		expect(aCentavos(12349)).toBe(123);
		expect(aCentavos(12350)).toBe(124);
	});

	it('redondea siempre hacia arriba al múltiplo', () => {
		expect(redondearArribaAMultiplo(3541, 50)).toBe(3550);
		expect(redondearArribaAMultiplo(3550, 50)).toBe(3550);
		expect(redondearArribaAMultiplo(12.2, 1)).toBe(13);
	});

	it('formatea con la moneda recibida', () => {
		expect(formatear(3550, { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 })).toBe(
			'$35.50'
		);
	});

	it('formatea una moneda sin decimales sin dividir por cien', () => {
		// Intl separa el codigo de moneda con un espacio duro, no con uno comun
		const formateado = formatear(12500, {
			codigo: 'PYG',
			decimales: 0,
			multiploRedondeoCentavos: 100
		}).replace(/\s/g, ' ');
		expect(formateado).toBe('PYG 12,500');
	});

	it('reusa el formateador de cada moneda', () => {
		const NumberFormat = Intl.NumberFormat;
		const constructor = vi.spyOn(Intl, 'NumberFormat').mockImplementation(function (
			...argumentos: ConstructorParameters<typeof NumberFormat>
		) {
			return new NumberFormat(...argumentos);
		});
		const moneda = { codigo: 'USD', decimales: 2, multiploRedondeoCentavos: 50 };
		formatear(3550, moneda);
		formatear(3550, moneda);
		formatear(3550, moneda);
		expect(constructor).toHaveBeenCalledTimes(1);

		formatear(3550, { codigo: 'EUR', decimales: 2, multiploRedondeoCentavos: 50 });
		expect(constructor).toHaveBeenCalledTimes(2);
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});
});
