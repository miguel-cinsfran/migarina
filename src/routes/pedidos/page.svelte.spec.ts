import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { db } from '$lib/datos/db';
import { pagosDesdeAdelanto } from '$lib/dominio/pedidos';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import Pagina from './+page.svelte';

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];

type PedidoSembrado = {
	id: string;
	estado: 'pendiente' | 'entregado';
	fechaEntrega?: string;
	totalCentavos: number;
	adelantoCentavos: number;
	entregadoEn?: number;
	cantidad?: number;
};

async function sembrar(datos: PedidoSembrado[]) {
	await db.open();
	await db.pedidos.bulkAdd(
		datos.map((dato) => ({
			id: dato.id,
			clienteId: null,
			fechaEntrega: dato.fechaEntrega ?? '',
			horaEntrega: '',
			lugarEntrega: '',
			envioCentavos: 0,
			pagos: pagosDesdeAdelanto(dato.adelantoCentavos, 1, dato.id),
			notas: '',
			estado: dato.estado,
			creadoEn: 1,
			entregadoEn: dato.entregadoEn ?? null
		}))
	);
	await db.lineasDePedido.bulkAdd(
		datos.map((dato) => ({
			id: `linea-${dato.id}`,
			pedidoId: dato.id,
			tipo: 'receta' as const,
			refId: 'galletas',
			nombre: 'Galletas',
			cantidad: dato.cantidad ?? 1,
			precioUnitarioCentavos: dato.totalCentavos,
			costoUnitarioCc: 0,
			creadoEn: 1
		}))
	);
}

function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
	return vista;
}

function filas(): HTMLElement[] {
	return [...document.querySelectorAll('ul.bloque li button')] as HTMLElement[];
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await Promise.all([
		db.pedidos.clear(),
		db.lineasDePedido.clear(),
		db.clientes.clear(),
		db.recetas.clear()
	]);
	if (vi.isFakeTimers()) vi.useRealTimers();
});

describe('índice de pedidos', () => {
	it('muestra las cinco filas con su cantidad, atrasados, dinero por cobrar y destino', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 8, 10, 12));
		await sembrar([
			...Array.from({ length: 8 }, (_, i) => ({
				id: `pendiente-${i}`,
				estado: 'pendiente' as const,
				fechaEntrega: i < 2 ? '2026-09-09' : '2026-09-11',
				totalCentavos: 10000,
				adelantoCentavos: 0
			})),
			...Array.from({ length: 7 }, (_, i) => ({
				id: `por-cobrar-${i}`,
				estado: 'entregado' as const,
				totalCentavos: 10000,
				adelantoCentavos: 0,
				entregadoEn: i + 1
			})),
			...Array.from({ length: 12 }, (_, i) => ({
				id: `cobrado-${i}`,
				estado: 'entregado' as const,
				totalCentavos: 10000,
				adelantoCentavos: 10000,
				entregadoEn: i + 20
			}))
		]);
		montar();

		await esperar(() => expect(filas()).toHaveLength(6));
		expect(filas().map((fila) => fila.getAttribute('aria-label'))).toEqual([
			'Qué preparar: Atrasado: 2 piezas',
			'Pendientes: 8 pedidos, 2 atrasados',
			'Por cobrar: 7 pedidos, $700.00',
			'Entregados: 19 pedidos',
			`${M.pedidos.clientes}: ${M.pedidos.valorClientes}`,
			`${M.listaDePrecios.titulo}: ${M.pedidos.valorPrecios}`
		]);
		expect(filas().map((fila) => fila.getAttribute('data-abre'))).toEqual([
			'/pedidos/preparar',
			'/pedidos/pendientes',
			'/pedidos/por-cobrar',
			'/pedidos/entregados',
			'/clientes',
			'/lista-de-precios'
		]);
		expect(
			[...document.querySelectorAll('h1, h2')].map((encabezado) => encabezado.textContent)
		).toEqual([M.barra.nombres.pedidos]);
		await expect
			.element(page.getByRole('link', { name: M.pedidos.nuevoPedido }))
			.toBeInTheDocument();
		await expect.element(page.getByRole('button', { name: /^Miga: /u })).toBeInTheDocument();
	});

	it('sin pedidos dice Ninguno, Nada por cobrar y Ninguno todavía', async () => {
		montar();

		await esperar(() => expect(filas()[0]?.getAttribute('aria-label')).toBe('Qué preparar: Nada'));
		expect(filas().map((fila) => fila.getAttribute('aria-label'))).toEqual([
			'Qué preparar: Nada',
			'Pendientes: Ninguno',
			'Por cobrar: Nada por cobrar',
			'Entregados: Ninguno todavía',
			`${M.pedidos.clientes}: ${M.pedidos.valorClientes}`,
			`${M.listaDePrecios.titulo}: ${M.pedidos.valorPrecios}`
		]);
	});

	it('no nombra los atrasados cuando no los hay', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 8, 10, 12));
		await sembrar(
			Array.from({ length: 3 }, (_, i) => ({
				id: `pendiente-${i}`,
				estado: 'pendiente' as const,
				fechaEntrega: '2026-09-11',
				totalCentavos: 10000,
				adelantoCentavos: 0
			}))
		);
		montar();

		await esperar(() =>
			expect(filas()[1].getAttribute('aria-label')).toBe('Pendientes: 3 pedidos')
		);
	});

	it('no tiene violaciones de accesibilidad', async () => {
		montar();

		await esperar(() => expect(filas()).toHaveLength(6));
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('la primera fila dice lo más próximo con la suma de piezas del primer grupo', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 8, 10, 12));
		await db.recetas.add({
			id: 'galletas',
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			preparacion: '',
			creadoEn: 1
		});
		await sembrar([
			{
				id: 'hoy-1',
				estado: 'pendiente',
				fechaEntrega: '2026-09-10',
				totalCentavos: 10000,
				adelantoCentavos: 0,
				cantidad: 10
			},
			{
				id: 'hoy-2',
				estado: 'pendiente',
				fechaEntrega: '2026-09-10',
				totalCentavos: 10000,
				adelantoCentavos: 0,
				cantidad: 14
			},
			{
				id: 'sin-fecha',
				estado: 'pendiente',
				totalCentavos: 10000,
				adelantoCentavos: 0,
				cantidad: 1
			}
		]);
		montar();

		await esperar(() =>
			expect(filas()[0].getAttribute('aria-label')).toBe('Qué preparar: Hoy: 24 piezas')
		);
	});

	it('dice Sin fecha en singular cuando solo hay un producto sin fecha', async () => {
		await sembrar([
			{
				id: 'sin-fecha',
				estado: 'pendiente',
				totalCentavos: 10000,
				adelantoCentavos: 0
			}
		]);
		montar();

		await esperar(() =>
			expect(filas()[0].getAttribute('aria-label')).toBe('Qué preparar: Sin fecha: 1 pieza')
		);
	});
});
