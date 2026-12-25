import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible } from '$lib/a11y/avisar.svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import { crearIngrediente, crearReceta } from '$lib/datos/consultas';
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
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	vi.restoreAllMocks();
	ruta.params.id = '';
});

describe('preparación de una receta', () => {
	it('muestra el título, los pasos numerados, el enlace de edición y el Volver a la ficha', async () => {
		const id = await crearReceta(undefined, {
			nombre: 'Alfajores',
			piezas: 24,
			recargoPorciento: null,
			preparacion: 'Hornear\nRellenar\nEmpanar'
		});
		ruta.params.id = id;
		montar();

		const titulo = page.getByRole('heading', {
			level: 1,
			name: M.recetas.tituloPreparacionDe('Alfajores')
		});
		await expect.element(titulo).toBeInTheDocument();
		expect(document.title).toBe(M.recetas.tituloPreparacionDe('Alfajores'));
		const pasos = [...document.querySelectorAll('ol li')].map((item) => item.textContent);
		expect(pasos).toEqual(['Hornear', 'Rellenar', 'Empanar']);
		await expect
			.element(page.getByRole('link', { name: M.recetas.botonEditarPreparacion }))
			.toHaveAttribute('href', `/recetas/${id}/editar`);
		await expect
			.element(page.getByRole('button', { name: M.comun.volverA('Alfajores') }))
			.toBeInTheDocument();
	});

	it('dice que no hay preparación cuando está vacía', async () => {
		await crearIngrediente(undefined, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 10000
		});
		const id = await crearReceta(undefined, {
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		ruta.params.id = id;
		montar();

		await expect
			.element(
				page.getByRole('heading', { level: 1, name: M.recetas.tituloPreparacionDe('Galletas') })
			)
			.toBeInTheDocument();
		await expect.element(page.getByText(M.recetas.verSinPreparacion)).toBeInTheDocument();
		expect(document.querySelectorAll('ol li')).toHaveLength(0);
	});

	it('no tiene violaciones de accesibilidad', async () => {
		const id = await crearReceta(undefined, {
			nombre: 'Alfajores',
			piezas: 24,
			recargoPorciento: null,
			preparacion: 'Hornear\nRellenar'
		});
		ruta.params.id = id;
		montar();
		await expect.element(page.getByText('Hornear')).toBeInTheDocument();

		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
