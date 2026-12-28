import '../app.css';
import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { actualizaciones } from '$lib/actualizacion/actualizaciones.svelte';
import { db } from '$lib/datos/db';
import { pagosDesdeAdelanto } from '$lib/dominio/pedidos';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import { sonido } from '$lib/sonido/sonido';
import Pagina from './+page.svelte';

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];

type PedidoSembrado = {
	id: string;
	estado: 'pendiente' | 'entregado';
	fechaEntrega: string;
	adelantoCentavos: number;
	entregadoEn?: number;
};

async function sembrar(datos: PedidoSembrado[]) {
	await db.open();
	await db.pedidos.bulkAdd(
		datos.map((dato) => ({
			id: dato.id,
			clienteId: null,
			fechaEntrega: dato.fechaEntrega,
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
			precioUnitarioCentavos: 10000,
			costoUnitarioCc: 5000,
			creadoEn: 1
		}))
	);
}

function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
	return vista;
}

function filasDe(etiqueta: string): HTMLElement[] {
	return [
		...document.querySelectorAll(`section[aria-label="${etiqueta}"] ul li button`)
	] as HTMLElement[];
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await Promise.all([db.pedidos.clear(), db.lineasDePedido.clear(), db.clientes.clear()]);
	if (vi.isFakeTimers()) vi.useRealTimers();
});

describe('pantalla de inicio', () => {
	it('muestra primero el atrasado, el de hoy y el de mañana, y no el de la semana próxima', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 8, 10, 12));
		await sembrar([
			{ id: 'lejos', estado: 'pendiente', fechaEntrega: '2026-09-17', adelantoCentavos: 0 },
			{ id: 'manana', estado: 'pendiente', fechaEntrega: '2026-09-11', adelantoCentavos: 0 },
			{ id: 'atrasado', estado: 'pendiente', fechaEntrega: '2026-09-09', adelantoCentavos: 0 },
			{ id: 'hoy', estado: 'pendiente', fechaEntrega: '2026-09-10', adelantoCentavos: 0 }
		]);
		montar();

		await esperar(() => expect(filasDe(M.inicio.entregasTitulo)).toHaveLength(3));
		const etiquetas = filasDe(M.inicio.entregasTitulo).map(
			(boton) => boton.getAttribute('aria-label') ?? ''
		);
		expect(etiquetas[0]).toContain('Atrasado');
		expect(etiquetas[1]).toContain('Entrega hoy');
		expect(etiquetas[2]).toContain('Entrega mañana');
	});

	it('sigue el orden de título, acción principal, entregas, por cobrar y ventas', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 8, 10, 12));
		await sembrar([
			{ id: 'hoy', estado: 'pendiente', fechaEntrega: '2026-09-10', adelantoCentavos: 0 },
			{
				id: 'cobrar',
				estado: 'entregado',
				fechaEntrega: '',
				adelantoCentavos: 0,
				entregadoEn: new Date(2026, 8, 9).getTime()
			}
		]);
		montar();

		await expect
			.element(page.getByRole('heading', { level: 1, name: M.barra.nombres.inicio }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('link', { name: M.pedidos.nuevoPedido }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('heading', { level: 2, name: M.inicio.entregasTitulo }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('heading', { level: 2, name: M.pedidos.porCobrarTitulo }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('heading', { level: 2, name: M.pedidos.ventasTitulo }))
			.toBeInTheDocument();

		const enlaces = [...document.querySelectorAll('a')].map((enlace) => enlace.textContent?.trim());
		expect(enlaces.slice(0, 2)).toEqual([M.pedidos.nuevoPedido, M.pedidos.anotarVenta]);
		const encabezados = [...document.querySelectorAll('h1, h2')].map(
			(encabezado) => encabezado.textContent
		);
		expect(encabezados).toEqual([
			M.barra.nombres.inicio,
			M.inicio.entregasTitulo,
			M.pedidos.porCobrarTitulo,
			M.pedidos.ventasTitulo
		]);
	});

	it('muestra los cinco por cobrar más viejos y el enlace a Por cobrar cuando hay siete', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 8, 10, 12));
		await sembrar(
			Array.from({ length: 7 }, (_, i) => ({
				id: `cobrar-${i}`,
				estado: 'entregado' as const,
				fechaEntrega: '',
				adelantoCentavos: 0,
				entregadoEn: new Date(2026, 8, i + 1).getTime()
			}))
		);
		montar();

		await esperar(() => expect(filasDe(M.pedidos.porCobrarTitulo)).toHaveLength(5));
		const etiquetas = filasDe(M.pedidos.porCobrarTitulo).map(
			(boton) => boton.getAttribute('aria-label') ?? ''
		);
		expect(etiquetas[0]).toContain('Entregado el 1 de septiembre');
		expect(etiquetas[4]).toContain('Entregado el 5 de septiembre');
		const enlace = page.getByRole('link', { name: M.inicio.verPorCobrar });
		await expect.element(enlace).toBeInTheDocument();
		expect(enlace.element().getAttribute('href')).toBe('/pedidos/por-cobrar');
	});

	it('pone Nuevo pedido y Anotar venta lado a lado, del mismo alto y sin desbordar', async () => {
		await page.viewport(360, 896);
		montar();
		const nuevo = page.getByRole('link', { name: M.pedidos.nuevoPedido });
		await expect.element(nuevo).toBeInTheDocument();
		await document.fonts.ready;

		const izquierda = nuevo.element().getBoundingClientRect();
		const enlace = page.getByRole('link', { name: M.pedidos.anotarVenta }).element();
		const derecha = enlace.getBoundingClientRect();
		expect(derecha.top).toBeCloseTo(izquierda.top, 0);
		expect(derecha.height).toBeCloseTo(izquierda.height, 0);
		expect(derecha.left).toBeGreaterThan(izquierda.right);
		expect(enlace.scrollWidth).toBeLessThanOrEqual(enlace.clientWidth);
	});

	it('en alto contraste, con letra más grande, los dos botones siguen en un renglón', async () => {
		// Los 400 de un teléfono menos el margen que pone el layout, que aquí no está.
		await page.viewport(368, 896);
		document.documentElement.setAttribute('data-tema', 'contraste');
		try {
			montar();
			const nuevo = page.getByRole('link', { name: M.pedidos.nuevoPedido });
			await expect.element(nuevo).toBeInTheDocument();
			await document.fonts.ready;
			expect(nuevo.element().getBoundingClientRect().height).toBeLessThan(60);
		} finally {
			document.documentElement.removeAttribute('data-tema');
		}
	});

	it('sin versión nueva no muestra el enlace a Actualizaciones', async () => {
		vi.spyOn(actualizaciones, 'nueva', 'get').mockReturnValue(null);
		montar();

		await expect
			.element(page.getByRole('link', { name: M.pedidos.nuevoPedido }))
			.toBeInTheDocument();
		expect(page.getByRole('link', { name: /Versión .* disponible/u }).query()).toBeNull();
	});

	it('con versión nueva muestra debajo de Nuevo pedido el enlace y suena al abrirlo', async () => {
		vi.spyOn(actualizaciones, 'nueva', 'get').mockReturnValue({
			version: '0.9.0',
			novedades: [],
			url: '',
			sha256: '',
			tamano: 0
		});
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar();

		const enlaces = [...document.querySelectorAll('a')].map((enlace) => enlace.textContent?.trim());
		expect(enlaces.slice(0, 3)).toEqual([
			M.pedidos.nuevoPedido,
			M.pedidos.anotarVenta,
			M.actualizaciones.disponible('0.9.0')
		]);
		const enlace = page.getByRole('link', { name: M.actualizaciones.disponible('0.9.0') });
		await expect.element(enlace).toBeInTheDocument();
		expect(enlace.element().getAttribute('href')).toBe('/ajustes/actualizaciones');
		const sinNavegar = (evento: Event) => evento.preventDefault();
		enlace.element().addEventListener('click', sinNavegar);
		await enlace.click();
		enlace.element().removeEventListener('click', sinNavegar);
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('abrir');
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('muestra debajo de Nuevo pedido el enlace Anotar venta y suena nuevo al abrirlo', async () => {
		const reproducir = vi.spyOn(sonido, 'reproducir');
		reproducir.mockClear();
		montar();

		const enlaces = [...document.querySelectorAll('a')].map((enlace) => enlace.textContent?.trim());
		expect(enlaces.slice(0, 2)).toEqual([M.pedidos.nuevoPedido, M.pedidos.anotarVenta]);
		const enlace = page.getByRole('link', { name: M.pedidos.anotarVenta });
		await expect.element(enlace).toBeInTheDocument();
		expect(enlace.element().getAttribute('href')).toBe('/pedidos/venta');
		expect(enlace.element().className).toContain('boton-secundario');
		const sinNavegar = (evento: Event) => evento.preventDefault();
		enlace.element().addEventListener('click', sinNavegar);
		await enlace.click();
		enlace.element().removeEventListener('click', sinNavegar);
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('nuevo');
	});

	it('muestra Ver ventas por mes debajo de las ventas aunque estén vacías y suena abrir', async () => {
		const reproducir = vi.spyOn(sonido, 'reproducir');
		reproducir.mockClear();
		montar();

		await expect
			.element(page.getByText(M.pedidos.resumenSemanaVacio, { exact: true }))
			.toBeInTheDocument();
		await expect
			.element(page.getByText(M.pedidos.resumenMesVacio, { exact: true }))
			.toBeInTheDocument();
		const enlace = page.getByRole('link', { name: M.ventas.verVentasPorMes });
		await expect.element(enlace).toBeInTheDocument();
		expect(enlace.element().getAttribute('href')).toBe('/ventas');
		expect(enlace.element().className).toContain('boton-secundario');
		const sinNavegar = (evento: Event) => evento.preventDefault();
		enlace.element().addEventListener('click', sinNavegar);
		await enlace.click();
		enlace.element().removeEventListener('click', sinNavegar);
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('abrir');
	});

	it('no tiene violaciones de accesibilidad', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 8, 10, 12));
		await sembrar([
			{ id: 'hoy', estado: 'pendiente', fechaEntrega: '2026-09-10', adelantoCentavos: 0 }
		]);
		montar();

		await esperar(() => expect(filasDe(M.inicio.entregasTitulo)).toHaveLength(1));
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
