import { describe, expect, it } from 'vitest';
import {
	cobradoCentavos,
	convertirPedido,
	pagosRecientesPrimero,
	costoDePedidoCc,
	gananciaDePedidoCc,
	rangoDeMes,
	rangoDeSemana,
	resumenDeVentas,
	pedidosPorCobrar,
	saldoCentavos,
	sobraCentavos,
	totalACobrarCentavos,
	totalDePedidoCentavos,
	type PedidoParaResumen
} from './pedidos';

const galleta = { cantidad: 24, precioUnitarioCentavos: 3550, costoUnitarioCc: 236111 };
const plato = { cantidad: 3, precioUnitarioCentavos: 2550, costoUnitarioCc: 170000 };

function entregadoEl(fecha: Date, lineas: PedidoParaResumen['lineas']): PedidoParaResumen {
	return { estado: 'entregado', entregadoEn: fecha.getTime(), lineas };
}

describe('totales del pedido', () => {
	it('suma 24 galletas a 35.50 cada una', () => {
		expect(totalDePedidoCentavos([galleta])).toBe(85200);
	});

	it('suma varias lineas y devuelve cero sin lineas', () => {
		expect(
			totalDePedidoCentavos([
				{ cantidad: 2, precioUnitarioCentavos: 3550, costoUnitarioCc: 236111 },
				{ cantidad: 3, precioUnitarioCentavos: 2550, costoUnitarioCc: 170000 }
			])
		).toBe(14750);
		expect(totalDePedidoCentavos([])).toBe(0);
	});

	it('suma el envío al total a cobrar sin meterlo en la ganancia ni en lo vendido', () => {
		const lineas = [{ cantidad: 2, precioUnitarioCentavos: 10000, costoUnitarioCc: 800000 }];
		expect(totalACobrarCentavos(lineas, 4000)).toBe(24000);
		expect(totalACobrarCentavos([], 4000)).toBe(4000);
		expect(totalDePedidoCentavos(lineas)).toBe(20000);
		expect(gananciaDePedidoCc(lineas)).toBe(400000);
		const ahora = new Date(2026, 9, 1, 12);
		expect(resumenDeVentas([entregadoEl(ahora, lineas)], rangoDeMes(ahora))).toEqual({
			pedidos: 1,
			cobradoCentavos: 20000,
			costoCc: 1600000,
			gananciaCc: 400000,
			sinCosto: 0
		});
	});

	it('suma el costo de 3 platos a 17.00 cada uno', () => {
		expect(costoDePedidoCc([plato])).toBe(510000);
	});

	it('suma el costo de varias lineas y devuelve cero sin lineas', () => {
		expect(
			costoDePedidoCc([
				{ cantidad: 24, precioUnitarioCentavos: 3550, costoUnitarioCc: 236111 },
				{ cantidad: 3, precioUnitarioCentavos: 2550, costoUnitarioCc: 170000 }
			])
		).toBe(6176664);
		expect(costoDePedidoCc([])).toBe(0);
	});

	it('calcula la ganancia de 3 platos', () => {
		expect(gananciaDePedidoCc([plato])).toBe(255000);
	});

	it('calcula la ganancia de las galletas y de un pedido vacio', () => {
		expect(gananciaDePedidoCc([galleta])).toBe(8520000 - 5666664);
		expect(gananciaDePedidoCc([])).toBe(0);
	});

	it('no cuenta como ganado lo que se vendió sin costo y lo cuenta aparte', () => {
		const lineas = [plato, { cantidad: 2, precioUnitarioCentavos: 4000, costoUnitarioCc: null }];
		expect(totalDePedidoCentavos(lineas)).toBe(15650);
		expect(costoDePedidoCc(lineas)).toBe(510000);
		expect(gananciaDePedidoCc(lineas)).toBe(255000);
		expect(
			resumenDeVentas(
				[entregadoEl(new Date(2026, 9, 1, 12), lineas)],
				rangoDeMes(new Date(2026, 9, 1, 12))
			)
		).toEqual({
			pedidos: 1,
			cobradoCentavos: 15650,
			costoCc: 510000,
			gananciaCc: 255000,
			sinCosto: 1
		});
	});

	it('cuenta todo lo cobrado como ganancia cuando ninguna línea tiene costo', () => {
		const lineas = [
			{ cantidad: 2, precioUnitarioCentavos: 4000, costoUnitarioCc: null },
			{ cantidad: 1, precioUnitarioCentavos: 1500, costoUnitarioCc: null }
		];
		expect(costoDePedidoCc(lineas)).toBe(0);
		expect(gananciaDePedidoCc(lineas)).toBe(0);
		expect(
			resumenDeVentas(
				[entregadoEl(new Date(2026, 9, 1, 12), lineas)],
				rangoDeMes(new Date(2026, 9, 1, 12))
			)
		).toEqual({
			pedidos: 1,
			cobradoCentavos: 9500,
			costoCc: 0,
			gananciaCc: 0,
			sinCosto: 2
		});
	});
});

describe('saldo del pedido', () => {
	it('resta un adelanto de 200.00 de un total de 852.00', () => {
		expect(saldoCentavos(85200, 20000)).toBe(65200);
	});

	it('nunca devuelve un saldo negativo aunque el adelanto pase el total', () => {
		expect(saldoCentavos(85200, 90000)).toBe(0);
	});

	it('devuelve cero con pago exacto y el total con adelanto cero', () => {
		expect(saldoCentavos(85200, 85200)).toBe(0);
		expect(saldoCentavos(85200, 0)).toBe(85200);
	});
});

describe('sobra del pedido', () => {
	it('calcula cuánto sobra cuando el adelanto pasa el total', () => {
		expect(sobraCentavos(5000, 10000)).toBe(5000);
		expect(sobraCentavos(5000, 5000)).toBe(0);
		expect(sobraCentavos(5000, 2000)).toBe(0);
	});
});

describe('pagos del pedido', () => {
	it('suma 100.00 y 50.00 y deja un saldo de 50.00 en un pedido de 200.00', () => {
		const pagos = [
			{ id: 'p1', montoCentavos: 10000, fecha: 10 },
			{ id: 'p2', montoCentavos: 5000, fecha: 20 }
		];
		expect(cobradoCentavos(pagos)).toBe(15000);
		expect(saldoCentavos(20000, cobradoCentavos(pagos))).toBe(5000);
		expect(cobradoCentavos([])).toBe(0);
	});

	it('convierte un adelanto en su primer pago con la fecha de creación', () => {
		expect(convertirPedido({ id: 'sin', adelantoCentavos: 0, creadoEn: 1234 })).toEqual({
			id: 'sin',
			creadoEn: 1234,
			pagos: []
		});
		expect(convertirPedido({ id: 'con', adelantoCentavos: 10000, creadoEn: 5678 })).toEqual({
			id: 'con',
			creadoEn: 5678,
			pagos: [{ id: 'con-adelanto', montoCentavos: 10000, fecha: 5678 }]
		});
	});

	it('ordena del más reciente al más viejo y a igual fecha el anotado último primero', () => {
		const pagos = [
			{ id: 'a', montoCentavos: 1000, fecha: 100 },
			{ id: 'b', montoCentavos: 2000, fecha: 200 },
			{ id: 'c', montoCentavos: 3000, fecha: 100 },
			{ id: 'd', montoCentavos: 4000, fecha: 200 }
		];
		expect(pagosRecientesPrimero(pagos).map((pago) => pago.id)).toEqual(['d', 'b', 'c', 'a']);
	});
});

describe('rango de semana', () => {
	it('va del lunes 28 de septiembre al domingo 4 de octubre de 2026', () => {
		const rango = rangoDeSemana(new Date(2026, 9, 1, 12));
		expect(new Date(rango.desde)).toEqual(new Date(2026, 8, 28, 0, 0, 0, 0));
		expect(new Date(rango.hasta)).toEqual(new Date(2026, 9, 4, 23, 59, 59, 999));
	});

	it('un domingo sigue cayendo en la semana que empieza el lunes anterior', () => {
		const rango = rangoDeSemana(new Date(2026, 9, 4, 23, 0));
		expect(new Date(rango.desde)).toEqual(new Date(2026, 8, 28, 0, 0, 0, 0));
		expect(new Date(rango.hasta)).toEqual(new Date(2026, 9, 4, 23, 59, 59, 999));
	});

	it('un lunes abre su propia semana', () => {
		const rango = rangoDeSemana(new Date(2026, 8, 28, 8));
		expect(new Date(rango.desde)).toEqual(new Date(2026, 8, 28, 0, 0, 0, 0));
		expect(new Date(rango.hasta)).toEqual(new Date(2026, 9, 4, 23, 59, 59, 999));
	});
});

describe('rango de mes', () => {
	it('cubre octubre entero desde el dia 1 a las 00:00', () => {
		const rango = rangoDeMes(new Date(2026, 9, 1, 12));
		expect(new Date(rango.desde)).toEqual(new Date(2026, 9, 1, 0, 0, 0, 0));
		expect(new Date(rango.hasta)).toEqual(new Date(2026, 9, 31, 23, 59, 59, 999));
	});

	it('cubre febrero de 2026 con sus 28 dias', () => {
		const rango = rangoDeMes(new Date(2026, 1, 15, 12));
		expect(new Date(rango.desde)).toEqual(new Date(2026, 1, 1, 0, 0, 0, 0));
		expect(new Date(rango.hasta)).toEqual(new Date(2026, 1, 28, 23, 59, 59, 999));
	});
});

describe('resumen de ventas', () => {
	const ahora = new Date(2026, 9, 1, 12);
	const semana = rangoDeSemana(ahora);
	const mes = rangoDeMes(ahora);
	const lineaPlatos: PedidoParaResumen['lineas'] = [plato];

	it('el lunes 28 de septiembre entra en la semana pero no en el mes', () => {
		const pedidos = [entregadoEl(new Date(2026, 8, 28, 12), lineaPlatos)];
		expect(resumenDeVentas(pedidos, semana)).toEqual({
			pedidos: 1,
			cobradoCentavos: 7650,
			costoCc: 510000,
			gananciaCc: 255000,
			sinCosto: 0
		});
		expect(resumenDeVentas(pedidos, mes)).toEqual({
			pedidos: 0,
			cobradoCentavos: 0,
			costoCc: 0,
			gananciaCc: 0,
			sinCosto: 0
		});
	});

	it('el domingo 27 de septiembre no entra en ninguno', () => {
		const pedidos = [entregadoEl(new Date(2026, 8, 27, 12), lineaPlatos)];
		expect(resumenDeVentas(pedidos, semana).pedidos).toBe(0);
		expect(resumenDeVentas(pedidos, mes).pedidos).toBe(0);
	});

	it('el domingo 4 de octubre a las 23:00 entra en los dos', () => {
		const pedidos = [entregadoEl(new Date(2026, 9, 4, 23, 0), lineaPlatos)];
		expect(resumenDeVentas(pedidos, semana).pedidos).toBe(1);
		expect(resumenDeVentas(pedidos, mes).pedidos).toBe(1);
	});

	it('un pedido pendiente no entra nunca', () => {
		const pedidos: PedidoParaResumen[] = [
			{ estado: 'pendiente', entregadoEn: null, lineas: lineaPlatos }
		];
		expect(resumenDeVentas(pedidos, semana).pedidos).toBe(0);
		expect(resumenDeVentas(pedidos, mes).pedidos).toBe(0);
	});

	it('suma dos pedidos entregados en el rango', () => {
		const pedidos = [
			entregadoEl(new Date(2026, 9, 1, 10), lineaPlatos),
			entregadoEl(new Date(2026, 9, 2, 10), [
				{ cantidad: 24, precioUnitarioCentavos: 3550, costoUnitarioCc: 236111 }
			])
		];
		expect(resumenDeVentas(pedidos, mes)).toEqual({
			pedidos: 2,
			cobradoCentavos: 7650 + 85200,
			costoCc: 510000 + 5666664,
			gananciaCc: (7650 + 85200) * 100 - (510000 + 5666664),
			sinCosto: 0
		});
	});
});

describe('pedidos por cobrar', () => {
	it('deja fuera los entregados sin saldo y los pendientes', () => {
		const pedidos = [
			{ id: 'pendiente', estado: 'pendiente' as const, saldoCentavos: 5000, entregadoEn: null },
			{ id: 'cobrado', estado: 'entregado' as const, saldoCentavos: 0, entregadoEn: 1 },
			{ id: 'debe', estado: 'entregado' as const, saldoCentavos: 5000, entregadoEn: 2 }
		];
		expect(pedidosPorCobrar(pedidos).map((pedido) => pedido.id)).toEqual(['debe']);
	});

	it('ordena del entregado hace más tiempo al más reciente', () => {
		const pedidos = [
			{ id: 'reciente', estado: 'entregado' as const, saldoCentavos: 1000, entregadoEn: 30 },
			{ id: 'viejo', estado: 'entregado' as const, saldoCentavos: 2000, entregadoEn: 10 },
			{ id: 'medio', estado: 'entregado' as const, saldoCentavos: 3000, entregadoEn: 20 }
		];
		expect(pedidosPorCobrar(pedidos).map((pedido) => pedido.id)).toEqual([
			'viejo',
			'medio',
			'reciente'
		]);
	});
});
