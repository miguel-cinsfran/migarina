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
	clienteId?: string;
	fechaEntrega?: string;
	totalCentavos: number;
	adelantoCentavos: number;
	entregadoEn?: number;
};

async function sembrar(datos: PedidoSembrado[]) {
	await db.open();
	await db.clientes.bulkPut([
		{ id: 'rosa', nombre: 'Rosa', telefono: '', creadoEn: 1 },
		{ id: 'ana', nombre: 'Ana', telefono: '', creadoEn: 1 },
		{ id: 'luz', nombre: 'Luz', telefono: '', creadoEn: 1 }
	]);
	await db.pedidos.bulkAdd(
		datos.map((dato) => ({
			id: dato.id,
			clienteId: dato.clienteId ?? null,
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
			cantidad: 1,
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

function filasDePedido(): HTMLElement[] {
	return [...document.querySelectorAll('ul.bloque li button')] as HTMLElement[];
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await Promise.all([db.pedidos.clear(), db.lineasDePedido.clear(), db.clientes.clear()]);
	if (vi.isFakeTimers()) vi.useRealTimers();
});

describe('pantalla de por cobrar', () => {
	it('muestra el total y los pedidos con saldo del más viejo al más reciente', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 8, 10, 12));
		await sembrar([
			{
				id: 'pendiente',
				estado: 'pendiente',
				clienteId: 'ana',
				fechaEntrega: '2026-09-09',
				totalCentavos: 10000,
				adelantoCentavos: 0
			},
			{
				id: 'cobrado',
				estado: 'entregado',
				clienteId: 'ana',
				totalCentavos: 10000,
				adelantoCentavos: 10000,
				entregadoEn: new Date(2026, 8, 2).getTime()
			},
			{
				id: 'reciente',
				estado: 'entregado',
				clienteId: 'luz',
				totalCentavos: 40000,
				adelantoCentavos: 0,
				entregadoEn: new Date(2026, 8, 5).getTime()
			},
			{
				id: 'viejo',
				estado: 'entregado',
				clienteId: 'rosa',
				totalCentavos: 10000,
				adelantoCentavos: 0,
				entregadoEn: new Date(2026, 8, 1).getTime()
			},
			{
				id: 'medio',
				estado: 'entregado',
				clienteId: 'ana',
				totalCentavos: 20000,
				adelantoCentavos: 0,
				entregadoEn: new Date(2026, 8, 3).getTime()
			}
		]);
		montar();

		const titulo = page.getByRole('heading', { level: 1, name: M.pedidos.porCobrarTitulo });
		await expect.element(titulo).toBeInTheDocument();
		expect(titulo.element().getAttribute('tabindex')).toBe('-1');
		await expect
			.element(page.getByRole('button', { name: M.comun.volverA(M.barra.nombres.pedidos) }))
			.toBeInTheDocument();
		expect(page.getByRole('heading', { level: 2 }).elements()).toEqual([]);
		await expect.element(page.getByText('En total: $700.00.', { exact: true })).toBeInTheDocument();
		expect(document.querySelector('.etiqueta')?.textContent).toBe('En total');
		expect(document.querySelector('p .cifra')?.textContent).toBe('$700.00');

		await esperar(() => expect(filasDePedido()).toHaveLength(3));
		expect(filasDePedido().map((fila) => fila.getAttribute('aria-label'))).toEqual([
			'Rosa. Entregado el 1 de septiembre. Total $100.00, falta cobrar $100.00.',
			'Ana. Entregado el 3 de septiembre. Total $200.00, falta cobrar $200.00.',
			'Luz. Entregado el 5 de septiembre. Total $400.00, falta cobrar $400.00.'
		]);
	});

	it('sin saldo pendiente no muestra el total y dice la lista vacía', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 8, 10, 12));
		await sembrar([
			{
				id: 'pendiente',
				estado: 'pendiente',
				clienteId: 'rosa',
				totalCentavos: 10000,
				adelantoCentavos: 0
			},
			{
				id: 'cobrado',
				estado: 'entregado',
				clienteId: 'rosa',
				totalCentavos: 10000,
				adelantoCentavos: 10000,
				entregadoEn: new Date(2026, 8, 1).getTime()
			}
		]);
		montar();

		await expect
			.element(page.getByText(M.pedidos.sinPorCobrar, { exact: true }))
			.toBeInTheDocument();
		expect(page.getByText(/^En total:/u).elements()).toEqual([]);
	});

	it('muestra el buscador con nueve pedidos por cobrar y filtra por cliente', async () => {
		await sembrar(
			Array.from({ length: 9 }, (_, i) => ({
				id: `cobrar-${i}`,
				estado: 'entregado' as const,
				clienteId: i % 2 === 0 ? 'rosa' : 'ana',
				totalCentavos: 10000,
				adelantoCentavos: 0,
				entregadoEn: i + 1
			}))
		);
		montar();

		const buscador = page.getByRole('searchbox', { name: M.busqueda.pedidos.etiqueta });
		await expect.element(buscador).toBeInTheDocument();
		await buscador.fill('Rosa');

		await esperar(() => expect(filasDePedido()).toHaveLength(5));
		const filas = filasDePedido();
		for (const fila of filas)
			expect(fila.getAttribute('aria-label')?.startsWith('Rosa.')).toBe(true);
	});

	it('no tiene violaciones de accesibilidad', async () => {
		await sembrar([
			{
				id: 'cobrar',
				estado: 'entregado',
				clienteId: 'rosa',
				totalCentavos: 10000,
				adelantoCentavos: 0,
				entregadoEn: 1
			}
		]);
		montar();

		await expect.element(page.getByText('En total: $100.00.', { exact: true })).toBeInTheDocument();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
