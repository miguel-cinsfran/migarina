import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { db } from '$lib/datos/db';
import { pagosDesdeAdelanto } from '$lib/dominio/pedidos';
import { M } from '$lib/mensajes/ui';
import Pagina from './+page.svelte';

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];

async function sembrarEntregados() {
	await db.open();
	await db.clientes.bulkPut([
		{ id: 'rosa', nombre: 'Rosa', telefono: '', creadoEn: 1 },
		{ id: 'ana', nombre: 'Ana', telefono: '', creadoEn: 1 }
	]);
	const pedidos = [];
	const lineas = [];
	for (let i = 0; i < 12; i++) {
		const id = `entregado-${i}`;
		pedidos.push({
			id,
			clienteId: i % 2 === 0 ? 'rosa' : 'ana',
			fechaEntrega: '',
			horaEntrega: '',
			lugarEntrega: '',
			envioCentavos: 0,
			pagos: pagosDesdeAdelanto(i >= 10 ? 5000 : i === 0 ? 10000 : 0, 1, id),
			notas: '',
			estado: 'entregado' as const,
			creadoEn: 1,
			entregadoEn: new Date(2026, 8, i + 1).getTime()
		});
		lineas.push({
			id: `linea-${i}`,
			pedidoId: id,
			tipo: 'receta' as const,
			refId: 'galletas',
			nombre: 'Galletas',
			cantidad: 1,
			precioUnitarioCentavos: 10000,
			costoUnitarioCc: 5000,
			creadoEn: 1
		});
	}
	await db.pedidos.bulkAdd(pedidos);
	await db.lineasDePedido.bulkAdd(lineas);
}

function filasDePedido(): HTMLElement[] {
	return [...document.querySelectorAll('button[aria-label]')].filter((boton) =>
		(boton.getAttribute('aria-label') ?? '').includes('Entregado el')
	) as HTMLElement[];
}

function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
	return vista;
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await Promise.all([db.pedidos.clear(), db.lineasDePedido.clear(), db.clientes.clear()]);
});

describe('pantalla de todos los entregados', () => {
	it('muestra los doce entregados, con saldo o sin él, del más reciente primero', async () => {
		await sembrarEntregados();
		montar();

		const titulo = page.getByRole('heading', {
			level: 1,
			name: M.pedidos.entregadosTitulo
		});
		await expect.element(titulo).toBeInTheDocument();
		expect(titulo.element().getAttribute('tabindex')).toBe('-1');
		await expect
			.element(
				page.getByRole('button', {
					name: M.comun.volverA(M.barra.nombres.pedidos)
				})
			)
			.toBeInTheDocument();
		expect(page.getByRole('heading', { level: 2 }).elements()).toEqual([]);

		await expect
			.element(
				page.getByRole('button', {
					name: 'Ana. Entregado el 12 de septiembre. Total $100.00, falta cobrar $50.00.'
				})
			)
			.toBeInTheDocument();
		const filas = filasDePedido();
		expect(filas).toHaveLength(12);
		expect(filas[0].getAttribute('aria-label')).toBe(
			'Ana. Entregado el 12 de septiembre. Total $100.00, falta cobrar $50.00.'
		);
		await expect
			.element(
				page.getByRole('button', {
					name: 'Rosa. Entregado el 1 de septiembre. Total $100.00, cobrado.'
				})
			)
			.toBeInTheDocument();
	});

	it('el buscador deja los entregados de un cliente', async () => {
		await sembrarEntregados();
		montar();

		const buscador = page.getByRole('searchbox', { name: M.busqueda.pedidos.etiqueta });
		await expect.element(buscador).toBeInTheDocument();
		await buscador.fill('Rosa');
		await expect
			.element(
				page.getByRole('button', {
					name: 'Rosa. Entregado el 1 de septiembre. Total $100.00, cobrado.'
				})
			)
			.toBeInTheDocument();

		const filas = filasDePedido();
		expect(filas).toHaveLength(6);
		for (const fila of filas)
			expect(fila.getAttribute('aria-label')?.startsWith('Rosa.')).toBe(true);
	});

	it('el título aparece una sola vez en la pantalla, en el h1', async () => {
		await sembrarEntregados();
		montar();

		const titulos = page.getByRole('heading', { name: M.pedidos.entregadosTitulo });
		await expect.element(titulos).toBeInTheDocument();
		expect(titulos.elements()).toHaveLength(1);
		expect(titulos.elements()[0].tagName).toBe('H1');
		expect(page.getByRole('heading', { level: 2 }).elements()).toEqual([]);
	});

	it('no tiene violaciones de accesibilidad', async () => {
		await sembrarEntregados();
		montar();
		await expect
			.element(page.getByRole('searchbox', { name: M.busqueda.pedidos.etiqueta }))
			.toBeInTheDocument();

		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
