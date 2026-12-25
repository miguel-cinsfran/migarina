import { describe, expect, it } from 'vitest';
import {
	productosDelMes,
	ventasPorMes,
	type LineaVendida,
	type PedidoVendido
} from './ventas-por-mes';

function linea(
	refId: string,
	nombre: string,
	cantidad: number,
	precioUnitarioCentavos: number,
	costoUnitarioCc: number | null,
	tipo: 'receta' | 'mercancia' = 'receta',
	presentacion?: { id: string; nombre: string; piezas: number }
): LineaVendida {
	return {
		tipo,
		refId,
		nombre,
		cantidad,
		precioUnitarioCentavos,
		costoUnitarioCc,
		...(presentacion ? { presentacion } : {})
	};
}

function entregado(fecha: Date, lineas: LineaVendida[]): PedidoVendido {
	return { estado: 'entregado', entregadoEn: fecha.getTime(), lineas };
}

const galletas = linea('galletas', 'Galletas', 2, 10000, 600000);

const resumenDiciembre = {
	pedidos: 1,
	cobradoCentavos: 20000,
	costoCc: 1200000,
	gananciaCc: 800000,
	sinCosto: 0
};

describe('ventasPorMes', () => {
	it('separa el 31 de diciembre a las 23:30 del 1 de enero a las 0:10 y ordena del más nuevo al más viejo', () => {
		const pedidos = [
			entregado(new Date(2026, 11, 31, 23, 30), [galletas]),
			entregado(new Date(2027, 0, 1, 0, 10), [galletas]),
			{ estado: 'pendiente' as const, entregadoEn: null, lineas: [galletas] }
		];

		expect(ventasPorMes(pedidos)).toEqual([
			{ mes: '2027-01', ...resumenDiciembre },
			{ mes: '2026-12', ...resumenDiciembre }
		]);
	});

	it('no lista meses sin ventas ni pedidos pendientes', () => {
		expect(
			ventasPorMes([
				{ estado: 'pendiente', entregadoEn: new Date(2026, 9, 5).getTime(), lineas: [galletas] }
			])
		).toEqual([]);
	});
});

describe('productosDelMes', () => {
	const vieja = entregado(new Date(2026, 10, 3, 12), [
		linea('galletas', 'Galletas viejas', 2, 10000, 600000)
	]);
	const nueva = entregado(new Date(2026, 10, 20, 12), [
		linea('galletas', 'Galletas', 3, 8000, 400000)
	]);
	const merged = {
		clave: 'receta:galletas',
		nombre: 'Galletas',
		cantidad: 5,
		vendidoCentavos: 44000,
		gananciaCc: 2000000,
		sinCosto: false
	};

	it('junta dos ventas de la misma receta con distinto precio y nombre, y toma el nombre más nuevo', () => {
		expect(productosDelMes([vieja, nueva], '2026-11')).toEqual([merged]);
		expect(productosDelMes([nueva, vieja], '2026-11')).toEqual([merged]);
	});

	it('ordena por ganancia, después vendido, después nombre, y deja sin costo al final aunque venda más', () => {
		const pedidos = [
			nueva,
			vieja,
			entregado(new Date(2026, 10, 10, 12), [
				linea('pastel', 'Pastel', 1, 40000, 1000000),
				linea('cupcakes', 'Cupcakes', 4, 11000, 600000),
				linea('tazas', 'Tazas', 10, 15000, null, 'mercancia')
			])
		];

		expect(productosDelMes(pedidos, '2026-11').map((producto) => producto.nombre)).toEqual([
			'Pastel',
			'Cupcakes',
			'Galletas',
			'Tazas'
		]);
		expect(productosDelMes(pedidos, '2026-11')).toEqual([
			{
				clave: 'receta:pastel',
				nombre: 'Pastel',
				cantidad: 1,
				vendidoCentavos: 40000,
				gananciaCc: 3000000,
				sinCosto: false
			},
			{
				clave: 'receta:cupcakes',
				nombre: 'Cupcakes',
				cantidad: 4,
				vendidoCentavos: 44000,
				gananciaCc: 2000000,
				sinCosto: false
			},
			merged,
			{
				clave: 'mercancia:tazas',
				nombre: 'Tazas',
				cantidad: 10,
				vendidoCentavos: 150000,
				gananciaCc: 0,
				sinCosto: true
			}
		]);
	});

	it('junta las presentaciones con las piezas sueltas del mismo producto y cuenta sus piezas', () => {
		const pedidos = [
			entregado(new Date(2026, 10, 10, 12), [
				linea('galletas', 'Galletas', 2, 38000, 2832600, 'receta', {
					id: 'docena',
					nombre: 'Docena',
					piezas: 12
				}),
				linea('galletas', 'Galletas', 3, 2361, 236050)
			])
		];

		expect(productosDelMes(pedidos, '2026-11')).toEqual([
			{
				clave: 'receta:galletas',
				nombre: 'Galletas',
				cantidad: 27,
				vendidoCentavos: 83083,
				gananciaCc: 1934950,
				sinCosto: false
			}
		]);
	});

	it('no mezcla productos de otro mes ni devuelve algo con un mes mal escrito', () => {
		const pedidos = [
			vieja,
			nueva,
			entregado(new Date(2026, 9, 25, 12), [linea('otro', 'Otro', 1, 5000, 100000)])
		];
		expect(productosDelMes(pedidos, '2026-10').map((producto) => producto.nombre)).toEqual([
			'Otro'
		]);
		expect(productosDelMes(pedidos, '2026-13')).toEqual([]);
		expect(productosDelMes(pedidos, 'noviembre')).toEqual([]);
	});

	it('da una clave distinta a una receta y una mercancía con el mismo nombre', () => {
		const pedidos = [
			entregado(new Date(2026, 10, 10, 12), [
				linea('galletas', 'Galletas', 2, 10000, 600000),
				linea('galletas', 'Galletas', 1, 15000, 500000, 'mercancia')
			])
		];
		expect(productosDelMes(pedidos, '2026-11').map((producto) => producto.clave)).toEqual([
			'mercancia:galletas',
			'receta:galletas'
		]);
	});

	it('solo marca sin costo cuando ninguna venta tenía costo y conserva la ganancia conocida', () => {
		const pedidos = [
			entregado(new Date(2026, 10, 5, 12), [linea('galletas', 'Galletas', 2, 10000, 600000)]),
			entregado(new Date(2026, 10, 15, 12), [linea('galletas', 'Galletas', 1, 10000, null)]),
			entregado(new Date(2026, 10, 20, 12), [
				linea('cupcakes', 'Cupcakes', 1, 10000, 500000),
				linea('pastel', 'Pastel', 1, 20000, 1000000)
			])
		];
		expect(productosDelMes(pedidos, '2026-11')).toEqual([
			{
				clave: 'receta:pastel',
				nombre: 'Pastel',
				cantidad: 1,
				vendidoCentavos: 20000,
				gananciaCc: 1000000,
				sinCosto: false
			},
			{
				clave: 'receta:galletas',
				nombre: 'Galletas',
				cantidad: 3,
				vendidoCentavos: 30000,
				gananciaCc: 800000,
				sinCosto: false
			},
			{
				clave: 'receta:cupcakes',
				nombre: 'Cupcakes',
				cantidad: 1,
				vendidoCentavos: 10000,
				gananciaCc: 500000,
				sinCosto: false
			}
		]);
	});
});
