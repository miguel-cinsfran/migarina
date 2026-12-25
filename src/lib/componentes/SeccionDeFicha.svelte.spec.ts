import '../../app.css';
import { createRawSnippet } from 'svelte';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { M } from '$lib/mensajes/ui';
import { sonido } from '$lib/sonido/sonido';
import SeccionDeFicha from './SeccionDeFicha.svelte';

const sinRegion = { rules: { region: { enabled: false } } };
const contenido = createRawSnippet(() => ({
	render: () => '<p>500 gramos de Harina</p>'
}));
const vistas: ReturnType<typeof render>[] = [];
const principales: HTMLElement[] = [];

function montar(...args: Parameters<typeof render>) {
	const vista = render(...args);
	vistas.push(vista);
	return vista;
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	for (const principal of principales.splice(0)) principal.remove();
	vi.restoreAllMocks();
});

describe('SeccionDeFicha', () => {
	it('nombra la sección con su h2 y pone el contenido debajo', async () => {
		montar(SeccionDeFicha, {
			titulo: 'Ingredientes',
			identificador: 'ingredientes-de-la-ficha',
			children: contenido
		});

		const seccion = page.getByRole('region', { name: 'Ingredientes' });
		await expect.element(seccion).toBeInTheDocument();
		const titulo = page.getByRole('heading', { level: 2, name: 'Ingredientes' });
		await expect.element(titulo).toBeInTheDocument();
		await expect.element(page.getByText('500 gramos de Harina')).toBeInTheDocument();
		expect(document.querySelector('section')?.getAttribute('aria-labelledby')).toBe(
			'ingredientes-de-la-ficha'
		);
		const hijos = [...(document.querySelector('section')?.children ?? [])];
		expect(hijos.map((elemento) => elemento.tagName)).toEqual(['DIV', 'P']);
		expect(page.getByRole('link', { name: M.recetas.botonEditar }).elements()).toHaveLength(0);
	});

	it('muestra el enlace Editar después del h2, con el nombre completo y su destino', async () => {
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar(SeccionDeFicha, {
			titulo: 'Ingredientes',
			identificador: 'ingredientes-de-la-ficha',
			destinoDeEditar: '/recetas/abc/ingredientes',
			etiquetaDeEditar: M.recetas.botonEditarIngredientes
		});

		const enlace = page.getByRole('link', { name: M.recetas.botonEditarIngredientes });
		await expect.element(enlace).toHaveAttribute('href', '/recetas/abc/ingredientes');
		await expect.element(enlace).toHaveTextContent(M.recetas.botonEditar);
		expect(enlace.element().getAttribute('aria-label')).toBe(M.recetas.botonEditarIngredientes);
		const sonda = document.createElement('div');
		sonda.style.borderColor = 'var(--color-borde-fuerte)';
		principales.push(sonda);
		document.body.appendChild(sonda);
		expect(getComputedStyle(enlace.element()).borderTopColor).toBe(
			getComputedStyle(sonda).borderTopColor
		);
		const elementos = [...(document.querySelector('section')?.querySelectorAll('h2, a') ?? [])];
		expect(elementos.map((elemento) => elemento.tagName)).toEqual(['H2', 'A']);

		const sinNavegar = (evento: Event) => evento.preventDefault();
		enlace.element().addEventListener('click', sinNavegar);
		await enlace.click();
		enlace.element().removeEventListener('click', sinNavegar);
		expect(reproducir).toHaveBeenCalledWith('abrir');
	});

	it('da al enlace un área de toque de al menos 44 por 44 y no corta el título a 320 px', async () => {
		const vista = montar(SeccionDeFicha, {
			titulo: 'Extras de la receta',
			identificador: 'extras-de-la-ficha',
			destinoDeEditar: '/recetas/abc/extras',
			etiquetaDeEditar: M.decoraciones.botonEditarDatos
		});
		vista.container.style.width = '320px';

		const enlace = page.getByRole('link', { name: M.decoraciones.botonEditarDatos });
		const rect = enlace.element().getBoundingClientRect();
		expect(rect.width).toBeGreaterThanOrEqual(44);
		expect(rect.height).toBeGreaterThanOrEqual(44);
		const titulo = page.getByRole('heading', { level: 2 }).element();
		expect(titulo.scrollWidth).toBeLessThanOrEqual(titulo.clientWidth + 1);
		expect(vista.container.scrollWidth).toBeLessThanOrEqual(321);
	});

	it('no tiene violaciones de accesibilidad con y sin editar', async () => {
		montar(SeccionDeFicha, {
			titulo: 'Preparación',
			identificador: 'preparacion-de-la-ficha',
			destinoDeEditar: '/recetas/abc/editar',
			etiquetaDeEditar: M.recetas.botonEditarPreparacion
		});
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);

		const sinEditar = montar(SeccionDeFicha, {
			titulo: 'Decoraciones',
			identificador: 'decoraciones-de-la-ficha'
		});
		const principal = document.createElement('main');
		principales.push(principal);
		document.body.appendChild(principal);
		principal.appendChild(sinEditar.container);
		expect((await axe.run(principal)).violations).toEqual([]);
	});
});
