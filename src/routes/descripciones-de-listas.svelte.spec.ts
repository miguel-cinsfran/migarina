import 'fake-indexeddb/auto';
import type { Component } from 'svelte';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import PaginaClientes from './clientes/+page.svelte';
import PaginaIngredientes from './ingredientes/+page.svelte';
import PaginaMercancias from './mercancias/+page.svelte';
import PaginaRecetas from './recetas/+page.svelte';

type Caso = {
	nombre: string;
	Pagina: Component;
	descripcion: string;
	vacio: string;
	elemento: string;
	sembrar: () => Promise<unknown>;
};

const casos: Caso[] = [
	{
		nombre: 'recetas',
		Pagina: PaginaRecetas,
		descripcion: M.recetas.descripcion,
		vacio: M.recetas.listaVacia,
		elemento: 'Galletas',
		sembrar: () =>
			db.recetas.add({
				id: 'receta-1',
				nombre: 'Galletas',
				piezas: 12,
				recargoPorciento: null,
				preparacion: '',
				creadoEn: 1
			})
	},
	{
		nombre: 'ingredientes',
		Pagina: PaginaIngredientes,
		descripcion: M.ingredientes.descripcion,
		vacio: M.ingredientes.listaVacia,
		elemento: 'Harina',
		sembrar: () =>
			db.ingredientes.add({
				id: 'ingrediente-1',
				nombre: 'Harina',
				familia: 'peso',
				cantidadBase: 1000,
				precioCentavos: 1000,
				creadoEn: 1
			})
	},
	{
		nombre: 'mercancías',
		Pagina: PaginaMercancias,
		descripcion: M.mercancias.descripcion,
		vacio: M.mercancias.listaVacia,
		elemento: 'Plato',
		sembrar: () =>
			db.mercancias.add({
				id: 'mercancia-1',
				nombre: 'Plato',
				recargoPorciento: null,
				creadoEn: 1
			})
	},
	{
		nombre: 'clientes',
		Pagina: PaginaClientes,
		descripcion: M.clientes.descripcion,
		vacio: M.clientes.listaVacia,
		elemento: 'María',
		sembrar: () =>
			db.clientes.add({
				id: 'cliente-1',
				nombre: 'María',
				telefono: '',
				creadoEn: 1
			})
	}
];

const vistas: ReturnType<typeof render>[] = [];

beforeEach(async () => {
	await db.open();
	for (const tabla of db.tables) {
		if (tabla.name !== 'ajustes') await tabla.clear();
	}
	await db.ajustes.put({
		id: 1,
		moneda: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 },
		recargoPorciento: 50,
		sonidos: false,
		recordatorios: { entregas: false, cobros: false, respaldo: false }
	});
});

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	for (const tabla of db.tables) {
		if (tabla.name !== 'ajustes') await tabla.clear();
	}
});

describe.each(casos)(
	'descripción de la lista de $nombre',
	({ Pagina, descripcion, vacio, elemento, sembrar }) => {
		it('aparece cuando la base está vacía', async () => {
			vistas.push(render(Pagina));

			await expect.element(page.getByText(vacio, { exact: true })).toBeInTheDocument();
			await expect.element(page.getByText(descripcion, { exact: true })).toBeInTheDocument();
		});

		it('desaparece cuando hay un elemento guardado y el elemento está', async () => {
			await sembrar();
			vistas.push(render(Pagina));

			await esperar(() =>
				expect(
					page.getByRole('button', { name: new RegExp(`^${elemento}\\b`, 'u') }).elements()
				).toHaveLength(1)
			);
			expect(page.getByText(descripcion, { exact: true }).elements()).toEqual([]);
		});
	}
);
