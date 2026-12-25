import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { BaseDeDatos, type LineaDePedido, type Pedido } from '../db';
import { resumenDeVentasActual } from './pedidos';
import { consultarVentasDelMes, consultarVentasPorMes } from './ventas-por-mes';

type LineaSembrada = Omit<LineaDePedido, 'id' | 'pedidoId' | 'creadoEn'>;
type PedidoSembrado = {
	id: string;
	entregadoEn: number | null;
	estado?: 'pendiente' | 'entregado';
	envioCentavos?: number;
	lineas: LineaSembrada[];
};

const bases: BaseDeDatos[] = [];
let numero = 0;

function baseNueva(): BaseDeDatos {
	const base = new BaseDeDatos(`prueba-ventas-mes-${numero++}`);
	bases.push(base);
	return base;
}

async function sembrar(base: BaseDeDatos, datos: PedidoSembrado[]) {
	await base.open();
	await base.pedidos.bulkAdd(
		datos.map((dato): Pedido => ({
			id: dato.id,
			clienteId: null,
			fechaEntrega: '',
			horaEntrega: '',
			lugarEntrega: '',
			envioCentavos: dato.envioCentavos ?? 0,
			pagos: [],
			notas: '',
			estado: dato.estado ?? 'entregado',
			creadoEn: 1,
			entregadoEn: dato.entregadoEn
		}))
	);
	await base.lineasDePedido.bulkAdd(
		datos.flatMap((dato, indice) =>
			dato.lineas.map((linea, orden): LineaDePedido => ({
				...linea,
				id: `linea-${indice}-${orden}`,
				pedidoId: dato.id,
				creadoEn: 1
			}))
		)
	);
}

function linea(
	refId: string,
	nombre: string,
	cantidad: number,
	precioUnitarioCentavos: number,
	costoUnitarioCc: number | null,
	tipo: 'receta' | 'mercancia' = 'receta'
): LineaSembrada {
	return { tipo, refId, nombre, cantidad, precioUnitarioCentavos, costoUnitarioCc };
}

afterEach(async () => {
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

describe('consultarVentasPorMes', () => {
	it('lista los meses con ventas del más nuevo al más viejo, sin pendientes ni envío', async () => {
		const base = baseNueva();
		await sembrar(base, [
			{
				id: 'dic',
				entregadoEn: new Date(2026, 11, 31, 23, 30).getTime(),
				envioCentavos: 5000,
				lineas: [linea('galletas', 'Galletas', 2, 10000, 600000)]
			},
			{
				id: 'ene',
				entregadoEn: new Date(2027, 0, 1, 0, 10).getTime(),
				envioCentavos: 3000,
				lineas: [linea('galletas', 'Galletas', 1, 10000, 600000)]
			},
			{
				id: 'pendiente',
				estado: 'pendiente',
				entregadoEn: null,
				lineas: [linea('galletas', 'Galletas', 10, 10000, 600000)]
			},
			{
				id: 'oct',
				entregadoEn: new Date(2026, 9, 15, 12).getTime(),
				lineas: [linea('tazas', 'Tazas', 1, 15000, null, 'mercancia')]
			}
		]);

		expect(await consultarVentasPorMes(base)).toEqual([
			{
				mes: '2027-01',
				pedidos: 1,
				cobradoCentavos: 10000,
				costoCc: 600000,
				gananciaCc: 400000,
				sinCosto: 0
			},
			{
				mes: '2026-12',
				pedidos: 1,
				cobradoCentavos: 20000,
				costoCc: 1200000,
				gananciaCc: 800000,
				sinCosto: 0
			},
			{
				mes: '2026-10',
				pedidos: 1,
				cobradoCentavos: 15000,
				costoCc: 0,
				gananciaCc: 0,
				sinCosto: 1
			}
		]);
	});

	it('da los mismos números que Inicio para el mes en curso', async () => {
		const base = baseNueva();
		const ahora = new Date(2026, 8, 15, 12);
		await sembrar(base, [
			{
				id: 'este-mes',
				entregadoEn: new Date(2026, 8, 10, 12).getTime(),
				envioCentavos: 4000,
				lineas: [
					linea('galletas', 'Galletas', 2, 10000, 600000),
					linea('tazas', 'Tazas', 1, 15000, null, 'mercancia')
				]
			},
			{
				id: 'mes-pasado',
				entregadoEn: new Date(2026, 7, 10, 12).getTime(),
				lineas: [linea('galletas', 'Galletas', 1, 10000, 600000)]
			}
		]);

		const actual = await resumenDeVentasActual(base, ahora);
		const porMes = await consultarVentasPorMes(base);
		expect(porMes.find((venta) => venta.mes === '2026-09')).toEqual({
			mes: '2026-09',
			pedidos: actual.mes.pedidos,
			cobradoCentavos: actual.mes.cobradoCentavos,
			costoCc: actual.mes.costoCc,
			gananciaCc: actual.mes.gananciaCc,
			sinCosto: actual.mes.sinCosto
		});
	});
});

describe('consultarVentasDelMes', () => {
	it('junta los productos del mes por tipo y referencia con el nombre más nuevo y sin costo al final', async () => {
		const base = baseNueva();
		await sembrar(base, [
			{
				id: 'v1',
				entregadoEn: new Date(2026, 10, 3, 12).getTime(),
				lineas: [linea('galletas', 'Galletas viejas', 2, 10000, 600000)]
			},
			{
				id: 'v2',
				entregadoEn: new Date(2026, 10, 20, 12).getTime(),
				lineas: [
					linea('galletas', 'Galletas', 3, 8000, 400000),
					linea('tazas', 'Tazas', 10, 15000, null, 'mercancia')
				]
			},
			{
				id: 'v3',
				entregadoEn: new Date(2026, 10, 10, 12).getTime(),
				lineas: [linea('pastel', 'Pastel', 1, 40000, 1000000)]
			},
			{
				id: 'otro-mes',
				entregadoEn: new Date(2026, 9, 25, 12).getTime(),
				lineas: [linea('galletas', 'Otras', 5, 10000, 600000)]
			}
		]);

		expect(await consultarVentasDelMes(base, '2026-11')).toEqual({
			resumen: {
				pedidos: 3,
				cobradoCentavos: 20000 + 24000 + 150000 + 40000,
				costoCc: 1200000 + 1200000 + 1000000,
				gananciaCc: 800000 + 1200000 + 3000000,
				sinCosto: 1
			},
			productos: [
				{
					clave: 'receta:pastel',
					nombre: 'Pastel',
					cantidad: 1,
					vendidoCentavos: 40000,
					gananciaCc: 3000000,
					sinCosto: false
				},
				{
					clave: 'receta:galletas',
					nombre: 'Galletas',
					cantidad: 5,
					vendidoCentavos: 44000,
					gananciaCc: 2000000,
					sinCosto: false
				},
				{
					clave: 'mercancia:tazas',
					nombre: 'Tazas',
					cantidad: 10,
					vendidoCentavos: 150000,
					gananciaCc: 0,
					sinCosto: true
				}
			]
		});
	});

	it('devuelve null con un mes sin ventas o mal escrito', async () => {
		const base = baseNueva();
		await sembrar(base, [
			{
				id: 'oct',
				entregadoEn: new Date(2026, 9, 15, 12).getTime(),
				lineas: [linea('galletas', 'Galletas', 1, 10000, 600000)]
			}
		]);

		expect(await consultarVentasDelMes(base, '2026-11')).toBeNull();
		expect(await consultarVentasDelMes(base, '2026-13')).toBeNull();
		expect(await consultarVentasDelMes(base, 'noviembre')).toBeNull();
	});
});
