import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible } from '$lib/a11y/avisar.svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import { agregarLinea, crearIngrediente, crearReceta } from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import Pagina from './+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' } }));
vi.mock('$app/state', () => ({ page: ruta }));
vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];

function montar() {
	vistas.push(render(Pagina));
}

beforeEach(() => {
	document.title = 'Otra pantalla';
});

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await db.recetas.clear();
	await db.lineasDeReceta.clear();
	await db.ingredientes.clear();
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	vi.restoreAllMocks();
	ruta.params.id = '';
});

describe('costos de una receta', () => {
	it('muestra el título, el resumen sin repetir el título y el Volver a la ficha', async () => {
		const ingrediente = await crearIngrediente(undefined, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const id = await crearReceta(undefined, {
			nombre: 'Alfajores',
			piezas: 24,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(undefined, id, ingrediente, 1000, 'g');
		ruta.params.id = id;
		montar();

		const titulo = page.getByRole('heading', {
			level: 1,
			name: M.recetas.tituloCostosDe('Alfajores')
		});
		await expect.element(titulo).toBeInTheDocument();
		expect(document.title).toBe(M.recetas.tituloCostosDe('Alfajores'));
		expect(document.querySelectorAll('h2')).toHaveLength(0);
		await expect
			.element(page.getByText(M.recetas.resumenEtiquetaTotal).first())
			.toBeInTheDocument();
		await expect
			.element(page.getByText(`${M.recetas.resumenEtiquetaIngredientes} $500.00`).first())
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: M.comun.volverA('Alfajores') }))
			.toBeInTheDocument();
	});

	it('muestra el texto de vacío cuando no hay ingredientes', async () => {
		const id = await crearReceta(undefined, {
			nombre: 'Alfajores',
			piezas: 24,
			recargoPorciento: null,
			preparacion: ''
		});
		ruta.params.id = id;
		montar();

		await expect.element(page.getByText(M.recetas.resumenVacio)).toBeInTheDocument();
		expect(document.querySelectorAll('h2')).toHaveLength(0);
	});

	it('muestra los costos de una receta con un ingrediente de precio cero', async () => {
		const ingrediente = await crearIngrediente(undefined, {
			nombre: 'Sal',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 0
		});
		const id = await crearReceta(undefined, {
			nombre: 'Alfajores',
			piezas: 24,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(undefined, id, ingrediente, 100, 'g');
		ruta.params.id = id;
		montar();

		await expect
			.element(page.getByText(M.recetas.resumenEtiquetaTotal).first())
			.toBeInTheDocument();
		expect(document.body.textContent).not.toContain(M.recetas.resumenVacio);
	});

	it('no tiene violaciones de accesibilidad', async () => {
		const ingrediente = await crearIngrediente(undefined, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const id = await crearReceta(undefined, {
			nombre: 'Alfajores',
			piezas: 24,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(undefined, id, ingrediente, 1000, 'g');
		ruta.params.id = id;
		montar();
		await expect
			.element(page.getByText(M.recetas.resumenEtiquetaTotal).first())
			.toBeInTheDocument();

		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
