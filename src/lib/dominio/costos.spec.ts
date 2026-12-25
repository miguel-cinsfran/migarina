import { describe, expect, it } from 'vitest';
import { MEDIDAS_DE_FABRICA } from './medidas';
import {
	cambioDePrecioPorciento,
	costoConGastos,
	costoDeDecoracionesPorPieza,
	costoDeHoraCc,
	costoDeLinea,
	costoDeTanda,
	costoPorPieza,
	costoUnitarioDeCompra,
	diferenciaDeCosto,
	gananciaPorPieza,
	parteDeGanancia,
	precioDeDocena,
	precioDeVenta,
	precioElegido,
	trabajoDeTandaCc
} from './costos';
import type { Ingrediente, LineaDeReceta, Medidas, Moneda, Trabajo } from './tipos';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };
const mantequilla: Ingrediente = {
	id: 'mantequilla',
	nombre: 'Mantequilla',
	familia: 'peso',
	cantidadBase: 1000,
	precioCentavos: 100000
};
const harina: Ingrediente = {
	id: 'harina',
	nombre: 'Harina',
	familia: 'peso',
	cantidadBase: 1000,
	precioCentavos: 50000
};
const huevos: Ingrediente = {
	id: 'huevos',
	nombre: 'Huevos',
	familia: 'conteo',
	cantidadBase: 12,
	precioCentavos: 60000
};
const lineas: LineaDeReceta[] = [
	{ ingredienteId: 'mantequilla', cantidad: 400, unidad: 'g' },
	{ ingredienteId: 'harina', cantidad: 600, unidad: 'g' },
	{ ingredienteId: 'huevos', cantidad: 3, unidad: 'u' }
];

describe('costos de recetas', () => {
	it('calcula líneas, tanda, pieza, venta, ganancia y docena', () => {
		const ingredientes = new Map([
			[mantequilla.id, mantequilla],
			[harina.id, harina],
			[huevos.id, huevos]
		]);
		const tanda = costoDeTanda(lineas, ingredientes);

		expect(costoDeLinea(mantequilla, lineas[0])).toBe(4000000);
		expect(costoDeLinea(harina, lineas[1])).toBe(3000000);
		expect(costoDeLinea(huevos, lineas[2])).toBe(1500000);
		expect(tanda).toEqual({ totalCc: 8500000, faltantes: [] });
		expect(costoPorPieza(tanda.totalCc, 36)).toBe(236111);
		expect(precioDeVenta(236111, 50, moneda)).toBe(3550);
		expect(gananciaPorPieza(3550, 236111)).toBe(118889);
		expect(precioDeDocena(3550)).toBe(42600);
	});

	it('suma los gastos por tanda y por pieza', () => {
		const resultado = costoConGastos(
			8500000,
			[
				{ montoCentavos: 2000, cada: 'tanda' },
				{ montoCentavos: 300, cada: 'pieza' }
			],
			36
		);

		expect(resultado).toEqual({ totalCc: 9780000, gastosCc: 1280000, porPiezaCc: 271667 });
	});

	it('sin gastos por pieza da lo mismo que antes por tanda', () => {
		const resultado = costoConGastos(
			8500000,
			[{ montoCentavos: 2000 }, { montoCentavos: 3000 }],
			36
		);

		expect(resultado).toEqual({ totalCc: 9000000, gastosCc: 500000, porPiezaCc: 250000 });
		expect(precioDeVenta(250000, 50, moneda)).toBe(3750);
		expect(precioDeDocena(3750)).toBe(45000);
	});

	it('suma el trabajo a la tanda y a la pieza sin meterlo en gastosCc', () => {
		expect(costoConGastos(8500000, [], 36, 1050000)).toEqual({
			totalCc: 9550000,
			gastosCc: 0,
			porPiezaCc: 265278
		});
		expect(costoConGastos(8500000, [{ montoCentavos: 2000, cada: 'tanda' }], 36, 1050000)).toEqual({
			totalCc: 9750000,
			gastosCc: 200000,
			porPiezaCc: 270833
		});
		expect(costoConGastos(8500000, [], 0, 7)).toEqual({
			totalCc: 8500007,
			gastosCc: 0,
			porPiezaCc: null
		});
	});

	it('sin piezas no cuenta los gastos por pieza', () => {
		expect(costoConGastos(8500000, [{ montoCentavos: 300, cada: 'pieza' }], 0)).toEqual({
			totalCc: 8500000,
			gastosCc: 0,
			porPiezaCc: null
		});
	});

	it('un gasto sin modo cuenta por tanda', () => {
		expect(costoConGastos(8500000, [{ montoCentavos: 2000 }], 36)).toEqual({
			totalCc: 8700000,
			gastosCc: 200000,
			porPiezaCc: 241667
		});
	});

	it('devuelve el costo de ingredientes cuando no hay gastos', () => {
		expect(costoConGastos(8500000, [], 36)).toEqual({
			totalCc: 8500000,
			gastosCc: 0,
			porPiezaCc: 236111
		});
		expect(costoConGastos(0, [], 36)).toEqual({ totalCc: 0, gastosCc: 0, porPiezaCc: 0 });
	});

	it('calcula el aumento del precio de la harina', () => {
		const harinaNueva = { ...harina, precioCentavos: 55000 };
		const ingredientes = new Map([
			[mantequilla.id, mantequilla],
			[harinaNueva.id, harinaNueva],
			[huevos.id, huevos]
		]);
		const tanda = costoDeTanda(lineas, ingredientes);

		expect(costoDeLinea(harinaNueva, lineas[1])).toBe(3300000);
		expect(tanda.totalCc).toBe(8800000);
		expect(costoPorPieza(tanda.totalCc, 36)).toBe(244444);
		expect(diferenciaDeCosto(236111, 244444)).toBe(8333);
	});
});

describe('costos de mercancías', () => {
	it('reparte los gastos de compra entre las unidades', () => {
		expect(costoUnitarioDeCompra(1500, 10, [{ concepto: 'Pasaje', montoCentavos: 2000 }])).toBe(
			170000
		);
		expect(precioDeVenta(170000, 50, moneda)).toBe(2550);
	});
});

describe('casos inválidos y faltantes', () => {
	it('rechaza una familia de unidad incorrecta', () => {
		expect(() =>
			costoDeLinea(huevos, { ingredienteId: 'huevos', cantidad: 1, unidad: 'g' })
		).toThrowError(/Huevos/);
	});

	it('rechaza una cantidad base no positiva', () => {
		expect(() => costoDeLinea({ ...harina, cantidadBase: 0 }, lineas[1])).toThrowError(/Harina/);
	});

	it('permite un ingrediente regalado', () => {
		expect(costoDeLinea({ ...harina, precioCentavos: 0 }, lineas[1])).toBe(0);
	});

	it('devuelve null si todavía no hay piezas', () => {
		expect(costoPorPieza(100, 0)).toBeNull();
	});

	it('devuelve cero y ningún faltante para una lista vacía', () => {
		expect(costoDeTanda([], new Map())).toEqual({ totalCc: 0, faltantes: [] });
	});

	it('informa ingredientes que no están en el mapa', () => {
		expect(
			costoDeTanda([{ ingredienteId: 'desconocido', cantidad: 1, unidad: 'u' }], new Map())
		).toEqual({
			totalCc: 0,
			faltantes: ['desconocido']
		});
	});

	// Sin estas dos, se puede borrar la conversion de unidades de costoDeLinea
	// y la bateria entera sigue en verde: todas las lineas de arriba estan
	// escritas en la unidad base, donde convertir no cambia nada.
	it('convierte una linea escrita en kilos', () => {
		expect(costoDeLinea(harina, { ingredienteId: 'harina', cantidad: 0.6, unidad: 'kg' })).toBe(
			3000000
		);
	});

	it('convierte una linea escrita en docenas', () => {
		expect(costoDeLinea(huevos, { ingredienteId: 'huevos', cantidad: 1, unidad: 'docena' })).toBe(
			6000000
		);
	});

	it('rechaza una cantidad de compra no positiva', () => {
		expect(() => costoUnitarioDeCompra(1500, 0, [])).toThrowError();
	});
});

describe('trabajo y gastos fijos', () => {
	const trabajo: Trabajo = {
		porHoraCentavos: 6000,
		gastosDelMesCentavos: 60000,
		horasDelMes: 60
	};

	it('reparte los gastos del mes entre las horas y cobra los minutos de la tanda', () => {
		expect(costoDeHoraCc(trabajo)).toBe(700000);
		expect(trabajoDeTandaCc(trabajo, 90)).toBe(1050000);
	});

	it('con gastos en cero no divide entre las horas', () => {
		expect(costoDeHoraCc({ porHoraCentavos: 6000, gastosDelMesCentavos: 0, horasDelMes: 0 })).toBe(
			600000
		);
	});

	it('con gastos y horas en cero devuelve null en la hora y cero en la tanda', () => {
		const sinHoras: Trabajo = {
			porHoraCentavos: 6000,
			gastosDelMesCentavos: 60000,
			horasDelMes: 0
		};
		expect(costoDeHoraCc(sinHoras)).toBeNull();
		expect(trabajoDeTandaCc(sinHoras, 90)).toBe(0);
	});

	it('sin trabajo o sin minutos cuenta cero', () => {
		expect(trabajoDeTandaCc(undefined, 90)).toBe(0);
		expect(trabajoDeTandaCc(trabajo, undefined)).toBe(0);
		expect(trabajoDeTandaCc(trabajo, 0)).toBe(0);
	});

	it('redondea una sola vez al final de la tanda', () => {
		const fraccion: Trabajo = {
			porHoraCentavos: 1000,
			gastosDelMesCentavos: 10000,
			horasDelMes: 3
		};
		expect(costoDeHoraCc(fraccion)).toBeCloseTo(433333.333333, 5);
		expect(trabajoDeTandaCc(fraccion, 30)).toBe(216667);
	});
});

describe('decoraciones', () => {
	it('suma el precio por pieza de cada decoración en centésimas', () => {
		expect(costoDeDecoracionesPorPieza([{ precioCentavos: 200 }, { precioCentavos: 150 }])).toBe(
			35000
		);
	});

	it('suma cero una decoración regalada y una lista vacía', () => {
		expect(costoDeDecoracionesPorPieza([{ precioCentavos: 0 }])).toBe(0);
		expect(costoDeDecoracionesPorPieza([])).toBe(0);
	});
});

describe('cambioDePrecioPorciento', () => {
	it('da 20 cuando la harina sube de 30 a 36 por kilo', () => {
		expect(
			cambioDePrecioPorciento(
				{ precioCentavos: 3000, cantidadBase: 1000 },
				{ precioCentavos: 3600, cantidadBase: 1000 }
			)
		).toBe(20);
		expect(
			cambioDePrecioPorciento(
				{ precioCentavos: 3000, cantidadBase: 1000 },
				{ precioCentavos: 3300, cantidadBase: 1000 }
			)
		).toBe(10);
	});

	it('da negativo cuando el precio baja', () => {
		expect(
			cambioDePrecioPorciento(
				{ precioCentavos: 3000, cantidadBase: 1000 },
				{ precioCentavos: 2400, cantidadBase: 1000 }
			)
		).toBe(-20);
		expect(
			cambioDePrecioPorciento(
				{ precioCentavos: 3000, cantidadBase: 1000 },
				{ precioCentavos: 1500, cantidadBase: 1000 }
			)
		).toBe(-50);
	});

	it('compara por unidad base y no por precio total', () => {
		expect(
			cambioDePrecioPorciento(
				{ precioCentavos: 3000, cantidadBase: 1000 },
				{ precioCentavos: 2700, cantidadBase: 900 }
			)
		).toBe(0);
		expect(
			cambioDePrecioPorciento(
				{ precioCentavos: 3000, cantidadBase: 1000 },
				{ precioCentavos: 6000, cantidadBase: 2000 }
			)
		).toBe(0);
	});

	it('redondea al entero más cercano', () => {
		expect(
			cambioDePrecioPorciento(
				{ precioCentavos: 100, cantidadBase: 100 },
				{ precioCentavos: 101, cantidadBase: 100 }
			)
		).toBe(1);
		expect(
			cambioDePrecioPorciento(
				{ precioCentavos: 3000, cantidadBase: 1000 },
				{ precioCentavos: 3000, cantidadBase: 1000 }
			)
		).toBe(0);
	});
});

describe('medidas de cocina en costos', () => {
	const harinaConPeso: Ingrediente = { ...harina, gramosPorTaza: 120 };

	it('cuenta tazas, cucharadas y cucharaditas de un ingrediente por peso', () => {
		expect(
			costoDeLinea(harinaConPeso, { ingredienteId: 'harina', cantidad: 2.5, unidad: 'taza' })
		).toBe(1500000);
		expect(
			costoDeLinea(harinaConPeso, { ingredienteId: 'harina', cantidad: 1, unidad: 'cucharada' })
		).toBe(37500);
		expect(
			costoDeLinea(harinaConPeso, { ingredienteId: 'harina', cantidad: 1, unidad: 'cucharadita' })
		).toBe(12500);
	});

	it('usa las medidas de los ajustes', () => {
		const medidas: Medidas = { ...MEDIDAS_DE_FABRICA, tazaMl: 250 };
		expect(
			costoDeLinea(
				harinaConPeso,
				{ ingredienteId: 'harina', cantidad: 2.5, unidad: 'taza' },
				medidas
			)
		).toBe(1500000);
	});

	it('cuenta como faltante una línea sin peso de taza o de otra familia', () => {
		const ingredientes = new Map([
			[harina.id, harina],
			[huevos.id, huevos]
		]);
		expect(
			costoDeTanda(
				[
					{ ingredienteId: 'harina', cantidad: 2.5, unidad: 'taza' },
					{ ingredienteId: 'huevos', cantidad: 1, unidad: 'taza' }
				],
				ingredientes
			)
		).toEqual({ totalCc: 0, faltantes: ['harina', 'huevos'] });
	});
});

describe('precio elegido y parte de ganancia', () => {
	it('da el precio fijo sin moverse cuando cambia el costo', () => {
		expect(
			precioElegido({
				precioFijoCentavos: 3500,
				costoCc: 236111,
				recargoPorciento: 50,
				moneda
			})
		).toBe(3500);
		expect(
			precioElegido({
				precioFijoCentavos: 3500,
				costoCc: 244444,
				recargoPorciento: 50,
				moneda
			})
		).toBe(3500);
		expect(
			precioElegido({
				precioFijoCentavos: 3500,
				costoCc: null,
				recargoPorciento: 50,
				moneda
			})
		).toBe(3500);
	});

	it('sin fijo usa el recargo y devuelve null sin costo', () => {
		expect(
			precioElegido({
				precioFijoCentavos: undefined,
				costoCc: 236111,
				recargoPorciento: 50,
				moneda
			})
		).toBe(3550);
		expect(
			precioElegido({
				precioFijoCentavos: null,
				costoCc: null,
				recargoPorciento: 50,
				moneda
			})
		).toBeNull();
	});

	it('calcula la parte del precio que es ganancia y da cero con precio cero', () => {
		expect(parteDeGanancia(3500, 236111)).toBe(33);
		expect(parteDeGanancia(3500, 244444)).toBe(30);
		expect(parteDeGanancia(2000, 236111)).toBe(-18);
		expect(parteDeGanancia(0, 236111)).toBe(0);
	});
});
