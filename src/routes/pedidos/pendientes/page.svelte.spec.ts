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
		{ id: 'ana', nombre: 'Ana', telefono: '', creadoEn: 1 }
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

describe('pantalla de pendientes', () => {
	it('muestra los pendientes y no los entregados, del atrasado al más próximo', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 8, 10, 12));
		await sembrar([
			{
				id: 'entregado',
				estado: 'entregado',
				clienteId: 'ana',
				totalCentavos: 10000,
				adelantoCentavos: 0,
				entregadoEn: new Date(2026, 8, 9).getTime()
			},
			{
				id: 'manana',
				estado: 'pendiente',
				clienteId: 'ana',
				fechaEntrega: '2026-09-11',
				totalCentavos: 10000,
				adelantoCentavos: 0
			},
			{
				id: 'hoy',
				estado: 'pendiente',
				clienteId: 'rosa',
				fechaEntrega: '2026-09-10',
				totalCentavos: 10000,
				adelantoCentavos: 0
			},
			{
				id: 'atrasado',
				estado: 'pendiente',
				clienteId: 'rosa',
				fechaEntrega: '2026-09-09',
				totalCentavos: 10000,
				adelantoCentavos: 0
			}
		]);
		montar();

		const titulo = page.getByRole('heading', { level: 1, name: M.pedidos.pendientesTitulo });
		await expect.element(titulo).toBeInTheDocument();
		expect(titulo.element().getAttribute('tabindex')).toBe('-1');
		await expect
			.element(page.getByRole('button', { name: M.comun.volverA(M.barra.nombres.pedidos) }))
			.toBeInTheDocument();
		expect(page.getByRole('heading', { level: 2 }).elements()).toEqual([]);
		expect(page.getByRole('searchbox', { name: M.busqueda.pedidos.etiqueta }).elements()).toEqual(
			[]
		);

		await esperar(() => expect(filasDePedido()).toHaveLength(3));
		const etiquetas = filasDePedido().map((fila) => fila.getAttribute('aria-label') ?? '');
		expect(etiquetas).toEqual([
			'Rosa. Atrasado, era el 9 de septiembre. Total $100.00, falta cobrar $100.00.',
			'Rosa. Entrega hoy. Total $100.00, falta cobrar $100.00.',
			'Ana. Entrega mañana. Total $100.00, falta cobrar $100.00.'
		]);
	});

	it('muestra el buscador con nueve pedidos y deja los de un cliente', async () => {
		await sembrar(
			Array.from({ length: 9 }, (_, i) => ({
				id: `pendiente-${i}`,
				estado: 'pendiente' as const,
				clienteId: i % 2 === 0 ? 'rosa' : 'ana',
				fechaEntrega: '2026-09-11',
				totalCentavos: 10000,
				adelantoCentavos: 0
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

	it('muestra el texto de lista vacía sin pedidos', async () => {
		montar();

		await expect
			.element(page.getByText(M.pedidos.sinPendientes, { exact: true }))
			.toBeInTheDocument();
		expect(page.getByRole('searchbox', { name: M.busqueda.pedidos.etiqueta }).elements()).toEqual(
			[]
		);
	});

	it('no tiene violaciones de accesibilidad', async () => {
		await sembrar([
			{
				id: 'pendiente',
				estado: 'pendiente',
				clienteId: 'rosa',
				fechaEntrega: '2026-09-11',
				totalCentavos: 10000,
				adelantoCentavos: 0
			}
		]);
		montar();

		await expect.element(page.getByRole('button', { name: /^Rosa\./u })).toBeInTheDocument();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
