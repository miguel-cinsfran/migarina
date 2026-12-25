import { createRawSnippet } from 'svelte';
import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { M } from '$lib/mensajes/ui';
import RecetasQueLlevan from './RecetasQueLlevan.svelte';

const sinRegion = { rules: { region: { enabled: false } } };
const volver = createRawSnippet(() => ({ render: () => '<button type="button">Volver</button>' }));

const filas = [
	{ recetaId: 'galletas', nombre: 'Galletas', detalle: '600 gramos' },
	{ recetaId: 'tarta', nombre: 'Tarta', detalle: '1 kilo' }
];

describe('RecetasQueLlevan', () => {
	it('muestra el h1, el Volver y una fila por receta con su detalle y destino', async () => {
		render(RecetasQueLlevan, {
			titulo: M.ingredientes.tituloRecetasDe('Harina'),
			vacio: M.ingredientes.vacioRecetas('Harina'),
			cargando: M.recetas.cargando,
			filas,
			volver
		});

		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Recetas con Harina' }))
			.toBeInTheDocument();
		await expect.element(page.getByRole('button', { name: 'Volver' })).toBeInTheDocument();
		const galletas = page.getByRole('button', { name: 'Galletas, 600 gramos' });
		await expect.element(galletas).toBeInTheDocument();
		expect(galletas.element().getAttribute('data-abre')).toBe('/recetas/galletas');
		await expect.element(page.getByRole('button', { name: 'Tarta, 1 kilo' })).toBeInTheDocument();
	});

	it('da el nombre y el detalle separados por una coma en el nombre accesible de la fila', async () => {
		render(RecetasQueLlevan, {
			titulo: M.ingredientes.tituloRecetasDe('Harina'),
			vacio: M.ingredientes.vacioRecetas('Harina'),
			cargando: M.recetas.cargando,
			filas: [{ recetaId: 'galletas', nombre: 'Galletas de chocolate', detalle: '600 gramos' }],
			volver
		});

		await expect
			.element(page.getByRole('button', { name: 'Galletas de chocolate, 600 gramos' }))
			.toBeInTheDocument();
	});

	it('muestra el texto de vacío cuando ninguna receta lleva el ingrediente', async () => {
		render(RecetasQueLlevan, {
			titulo: M.decoraciones.tituloRecetasDe('Crema'),
			vacio: M.decoraciones.vacioRecetas('Crema'),
			cargando: M.recetas.cargando,
			filas: [],
			volver
		});

		await expect.element(page.getByText('Ninguna receta lleva Crema.')).toBeInTheDocument();
		expect(page.getByRole('button', { name: /Galletas/ }).elements()).toEqual([]);
	});

	it('muestra el texto de carga y no el de vacío mientras llegan las filas', async () => {
		render(RecetasQueLlevan, {
			titulo: M.ingredientes.tituloRecetasDe('Harina'),
			vacio: M.ingredientes.vacioRecetas('Harina'),
			cargando: M.recetas.cargando,
			filas: undefined,
			volver
		});

		await expect.element(page.getByText('Cargando recetas.')).toBeInTheDocument();
		expect(page.getByText('Ninguna receta lleva Harina.').elements()).toEqual([]);
	});

	it('sin título no dibuja encabezado y muestra el Volver y el texto de carga', async () => {
		render(RecetasQueLlevan, {
			titulo: undefined,
			vacio: M.ingredientes.vacioRecetas('Harina'),
			cargando: M.recetas.cargando,
			filas: undefined,
			volver
		});

		await expect.element(page.getByText('Cargando recetas.')).toBeInTheDocument();
		await expect.element(page.getByRole('button', { name: 'Volver' })).toBeInTheDocument();
		expect(page.getByRole('heading').elements()).toEqual([]);
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(RecetasQueLlevan, {
			titulo: M.ingredientes.tituloRecetasDe('Harina'),
			vacio: M.ingredientes.vacioRecetas('Harina'),
			cargando: M.recetas.cargando,
			filas,
			volver
		});
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
