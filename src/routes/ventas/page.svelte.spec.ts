import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import Pagina from './+page.svelte';

const demora = vi.hoisted(() => ({ activa: false, resolver: null as (() => void) | null }));
vi.mock('$lib/datos/consultas', async (importOriginal) => {
	const original = await importOriginal<typeof import('$lib/datos/consultas')>();
	return {
		...original,
		consultarVentasPorMes: (base?: Parameters<typeof original.consultarVentasPorMes>[0]) => {
			if (!demora.activa) return original.consultarVentasPorMes(base);
			return new Promise<Awaited<ReturnType<typeof original.consultarVentasPorMes>>>((resolver) => {
				demora.resolver = () => void original.consultarVentasPorMes(base).then(resolver);
			});
		}
	};
});

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];

type PedidoSembrado = {
	id: string;
	estado: 'pendiente' | 'entregado';
	entregadoEn: number | null;
	envioCentavos?: number;
	nombre: string;
	cantidad: number;
	precioUnitarioCentavos: number;
	costoUnitarioCc: number | null;
};

async function sembrar(datos: PedidoSembrado[]) {
	await db.open();
	await db.pedidos.bulkAdd(
		datos.map((dato) => ({
			id: dato.id,
			clienteId: null,
			fechaEntrega: '',
			horaEntrega: '',
			lugarEntrega: '',
			envioCentavos: dato.envioCentavos ?? 0,
			pagos: [],
			notas: '',
			estado: dato.estado,
			creadoEn: 1,
			entregadoEn: dato.entregadoEn
		}))
	);
	await db.lineasDePedido.bulkAdd(
		datos.map((dato) => ({
			id: `linea-${dato.id}`,
			pedidoId: dato.id,
			tipo: 'receta' as const,
			refId: dato.id,
			nombre: dato.nombre,
			cantidad: dato.cantidad,
			precioUnitarioCentavos: dato.precioUnitarioCentavos,
			costoUnitarioCc: dato.costoUnitarioCc,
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
	await Promise.all([db.pedidos.clear(), db.lineasDePedido.clear()]);
	demora.activa = false;
	demora.resolver = null;
	if (vi.isFakeTimers()) vi.useRealTimers();
});

describe('pantalla de ventas por mes', () => {
	it('muestra una fila por mes con ventas, del más nuevo al más viejo, sin pendientes ni envío', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 20, 12));
		await sembrar([
			{
				id: 'oct',
				estado: 'entregado',
				entregadoEn: new Date(2026, 9, 15, 12).getTime(),
				nombre: 'Tazas',
				cantidad: 3,
				precioUnitarioCentavos: 15000,
				costoUnitarioCc: null
			},
			{
				id: 'dic',
				estado: 'entregado',
				entregadoEn: new Date(2026, 11, 31, 23, 30).getTime(),
				envioCentavos: 5000,
				nombre: 'Galletas',
				cantidad: 2,
				precioUnitarioCentavos: 10000,
				costoUnitarioCc: 600000
			},
			{
				id: 'nov',
				estado: 'entregado',
				entregadoEn: new Date(2026, 10, 10, 12).getTime(),
				nombre: 'Pastel',
				cantidad: 1,
				precioUnitarioCentavos: 40000,
				costoUnitarioCc: 1000000
			},
			{
				id: 'pendiente',
				estado: 'pendiente',
				entregadoEn: null,
				nombre: 'Pendiente',
				cantidad: 5,
				precioUnitarioCentavos: 10000,
				costoUnitarioCc: 600000
			}
		]);
		demora.activa = true;
		montar();

		await expect.element(page.getByText(M.ventas.cargando, { exact: true })).toBeInTheDocument();
		expect(page.getByText(M.ventas.sinVentas, { exact: true }).query()).toBeNull();
		demora.activa = false;
		demora.resolver?.();
		const titulo = page.getByRole('heading', { level: 1, name: M.ventas.titulo });
		await expect.element(titulo).toBeInTheDocument();
		expect(titulo.element().getAttribute('tabindex')).toBe('-1');
		await expect
			.element(page.getByRole('button', { name: M.comun.volverA(M.barra.nombres.inicio) }))
			.toBeInTheDocument();

		await esperar(() => expect(filas()).toHaveLength(3));
		expect(filas().map((fila) => fila.getAttribute('aria-label'))).toEqual([
			'Diciembre: Vendido $200.00, ganancia $80.00',
			'Noviembre: Vendido $400.00, ganancia $300.00',
			'Octubre: Vendido $450.00, ganancia $0.00'
		]);
		expect(filas().map((fila) => fila.getAttribute('data-abre'))).toEqual([
			'/ventas/2026-12',
			'/ventas/2026-11',
			'/ventas/2026-10'
		]);
		expect(page.getByText(M.ventas.cargando, { exact: true }).query()).toBeNull();
	});

	it('dice que no hay ventas todavía cuando no hay ninguna', async () => {
		montar();

		await expect.element(page.getByText(M.ventas.sinVentas, { exact: true })).toBeInTheDocument();
		expect(filas()).toEqual([]);
		expect(page.getByText(M.ventas.cargando, { exact: true }).query()).toBeNull();
	});

	it('con dos meses de 1200 y 600 la segunda barra mide la mitad y conserva los nombres', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 20, 12));
		await sembrar([
			{
				id: 'dic',
				estado: 'entregado',
				entregadoEn: new Date(2026, 11, 20, 12).getTime(),
				nombre: 'Galletas',
				cantidad: 12,
				precioUnitarioCentavos: 10000,
				costoUnitarioCc: 600000
			},
			{
				id: 'nov',
				estado: 'entregado',
				entregadoEn: new Date(2026, 10, 10, 12).getTime(),
				nombre: 'Pastel',
				cantidad: 6,
				precioUnitarioCentavos: 10000,
				costoUnitarioCc: 600000
			}
		]);
		montar();

		await esperar(() => expect(filas()).toHaveLength(2));
		expect(filas().map((fila) => fila.getAttribute('aria-label'))).toEqual([
			'Diciembre: Vendido $1,200.00, ganancia $480.00',
			'Noviembre: Vendido $600.00, ganancia $240.00'
		]);
		const barras = [...document.querySelectorAll('ul.bloque li .barra')] as HTMLElement[];
		expect(barras).toHaveLength(2);
		expect(barras[0].getBoundingClientRect().width).toBeGreaterThan(0);
		expect(barras[1].getBoundingClientRect().width).toBeCloseTo(
			barras[0].getBoundingClientRect().width / 2,
			1
		);
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('pone el foco en el h1 y no tiene violaciones de accesibilidad', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 20, 12));
		await sembrar([
			{
				id: 'dic',
				estado: 'entregado',
				entregadoEn: new Date(2026, 11, 20, 12).getTime(),
				nombre: 'Galletas',
				cantidad: 2,
				precioUnitarioCentavos: 10000,
				costoUnitarioCc: 600000
			}
		]);
		montar();

		const titulo = page.getByRole('heading', { level: 1, name: M.ventas.titulo });
		await esperar(() => expect(filas()).toHaveLength(1));
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
