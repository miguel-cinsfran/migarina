import { describe, expect, it } from 'vitest';
import { loQueHayQuePreparar, type PedidoParaPreparar, type RecetaParaPreparar } from './preparar';

const HOY = new Date(2026, 8, 10, 12).getTime();
const GALLETAS: RecetaParaPreparar = { id: 'r1', nombre: 'Galletas', piezas: 12 };
const TARTA: RecetaParaPreparar = { id: 'r2', nombre: 'Tarta', piezas: 8 };

function linea(
	refId: string,
	nombre: string,
	cantidad: number,
	tipo: 'receta' | 'mercancia' = 'receta',
	presentacion?: { id: string; nombre: string; piezas: number }
) {
	return { tipo, refId, nombre, cantidad, ...(presentacion ? { presentacion } : {}) };
}

function pedido(
	fechaEntrega: string,
	lineas: ReturnType<typeof linea>[],
	estado: 'pendiente' | 'entregado' = 'pendiente'
): PedidoParaPreparar {
	return { estado, fechaEntrega, lineas };
}

describe('lo que hay que preparar', () => {
	it('suma dos pedidos de mañana y calcula las tandas de la receta', () => {
		const grupos = loQueHayQuePreparar(
			[
				pedido('2026-09-11', [linea('r1', 'Galletas', 10)]),
				pedido('2026-09-11', [linea('r1', 'Galletas', 14)])
			],
			[GALLETAS],
			HOY
		);

		expect(grupos).toEqual([
			{
				dia: '2026-09-11',
				productos: [
					{
						tipo: 'receta',
						refId: 'r1',
						nombre: 'Galletas',
						cantidad: 24,
						piezasPorTanda: 12,
						tandas: 2
					}
				]
			}
		]);
	});

	it('deja las mismas galletas de hoy y mañana en dos grupos con sus tandas', () => {
		const grupos = loQueHayQuePreparar(
			[
				pedido('2026-09-10', [linea('r1', 'Galletas', 10)]),
				pedido('2026-09-11', [linea('r1', 'Galletas', 14)])
			],
			[GALLETAS],
			HOY
		);

		expect(
			grupos.map((grupo) => [grupo.dia, grupo.productos[0].cantidad, grupo.productos[0].tandas])
		).toEqual([
			['2026-09-10', 10, 1],
			['2026-09-11', 14, 1.5]
		]);
	});

	it('junta en un solo grupo atrasado los pedidos de días pasados y ordena los días', () => {
		const grupos = loQueHayQuePreparar(
			[
				pedido('2026-09-12', [linea('r1', 'Galletas', 1)]),
				pedido('', [linea('m1', 'Tuppers', 1, 'mercancia')]),
				pedido('2026-09-08', [linea('r1', 'Galletas', 2)]),
				pedido('2026-09-09', [linea('r1', 'Galletas', 4)])
			],
			[GALLETAS],
			HOY
		);

		expect(grupos.map((grupo) => grupo.dia)).toEqual(['atrasado', '2026-09-12', '']);
		expect(grupos[0].productos[0].cantidad).toBe(6);
	});

	it('no cuenta un pedido entregado ni uno sin productos', () => {
		const grupos = loQueHayQuePreparar(
			[
				pedido('2026-09-11', [linea('r1', 'Galletas', 24)]),
				pedido('2026-09-11', [linea('r1', 'Galletas', 10)], 'entregado'),
				pedido('2026-09-11', [])
			],
			[GALLETAS],
			HOY
		);

		expect(grupos).toEqual([
			{
				dia: '2026-09-11',
				productos: [
					{
						tipo: 'receta',
						refId: 'r1',
						nombre: 'Galletas',
						cantidad: 24,
						piezasPorTanda: 12,
						tandas: 2
					}
				]
			}
		]);
	});

	it('redondea 30 piezas de a 12 a dos tandas y media', () => {
		const grupos = loQueHayQuePreparar(
			[pedido('2026-09-11', [linea('r1', 'Galletas', 30)])],
			[GALLETAS],
			HOY
		);

		expect(grupos[0].productos[0].tandas).toBe(2.5);
	});

	it('cuenta las piezas de las presentaciones: 2 docenas y 3 sueltas son 27', () => {
		const docena = { id: 'docena', nombre: 'Docena', piezas: 12 };
		const grupos = loQueHayQuePreparar(
			[
				pedido('2026-09-11', [
					linea('r1', 'Galletas', 2, 'receta', docena),
					linea('r1', 'Galletas', 3)
				])
			],
			[GALLETAS],
			HOY
		);

		expect(grupos[0].productos).toEqual([
			{
				tipo: 'receta',
				refId: 'r1',
				nombre: 'Galletas',
				cantidad: 27,
				piezasPorTanda: 12,
				tandas: 2.5
			}
		]);
	});

	it('muestra una receta borrada como mercancía y ordena recetas antes que mercancías', () => {
		const grupos = loQueHayQuePreparar(
			[
				pedido('2026-09-11', [
					linea('m1', 'Tuppers', 2, 'mercancia'),
					linea('r3', 'Borrada', 3),
					linea('r2', 'Tarta', 8)
				])
			],
			[GALLETAS, TARTA],
			HOY
		);

		expect(grupos[0].productos).toEqual([
			{
				tipo: 'receta',
				refId: 'r2',
				nombre: 'Tarta',
				cantidad: 8,
				piezasPorTanda: 8,
				tandas: 1
			},
			{ tipo: 'mercancia', refId: 'r3', nombre: 'Borrada', cantidad: 3 },
			{ tipo: 'mercancia', refId: 'm1', nombre: 'Tuppers', cantidad: 2 }
		]);
	});
});
