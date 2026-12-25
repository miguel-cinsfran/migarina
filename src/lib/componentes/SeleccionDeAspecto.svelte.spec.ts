import { page } from 'vitest/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { obtenerAvisoVisible, resetearAvisoVisible } from '$lib/a11y/avisar.svelte';
import SeleccionDeAspecto from './SeleccionDeAspecto.svelte';

beforeEach(() => {
	localStorage.clear();
	document.documentElement.removeAttribute('data-tema');
	resetearAvisoVisible();
});

describe('SeleccionDeAspecto', () => {
	it('no tiene violaciones de accesibilidad', async () => {
		render(SeleccionDeAspecto);
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('muestra el título y las cuatro opciones con sus descripciones', async () => {
		render(SeleccionDeAspecto);
		await expect.element(page.getByRole('heading', { name: 'Aspecto' })).toBeInTheDocument();
		await expect
			.element(page.getByRole('radio', { name: 'Según el teléfono' }))
			.toBeInTheDocument();
		await expect.element(page.getByRole('radio', { name: 'Claro' })).toBeInTheDocument();
		await expect.element(page.getByRole('radio', { name: 'Oscuro' })).toBeInTheDocument();
		await expect.element(page.getByRole('radio', { name: 'Alto contraste' })).toBeInTheDocument();
		await expect
			.element(page.getByText('Claro u oscuro, igual que el resto del teléfono.'))
			.toBeInTheDocument();
		await expect
			.element(page.getByText('Negro, blanco y amarillo, con bordes marcados.'))
			.toBeInTheDocument();
	});

	it('elegir Oscuro lo aplica, lo guarda y lo anuncia', async () => {
		render(SeleccionDeAspecto);
		await page.getByRole('radio', { name: 'Oscuro' }).click();
		expect(document.documentElement.getAttribute('data-tema')).toBe('oscuro');
		expect(localStorage.getItem('aspecto')).toBe('oscuro');
		expect(obtenerAvisoVisible()?.mensaje).toBe('Aspecto: Oscuro.');
	});

	it('elegir Claro lo aplica, lo guarda y lo anuncia', async () => {
		render(SeleccionDeAspecto);
		await page.getByRole('radio', { name: 'Claro' }).click();
		expect(document.documentElement.getAttribute('data-tema')).toBe('claro');
		expect(localStorage.getItem('aspecto')).toBe('claro');
		expect(obtenerAvisoVisible()?.mensaje).toBe('Aspecto: Claro.');
	});

	it('elegir Alto contraste lo aplica, lo guarda y lo anuncia', async () => {
		render(SeleccionDeAspecto);
		await page.getByRole('radio', { name: 'Alto contraste' }).click();
		expect(document.documentElement.getAttribute('data-tema')).toBe('contraste');
		expect(localStorage.getItem('aspecto')).toBe('contraste');
		expect(obtenerAvisoVisible()?.mensaje).toBe('Aspecto: Alto contraste.');
	});

	it('arranca con la preferencia guardada marcada', async () => {
		localStorage.setItem('aspecto', 'oscuro');
		render(SeleccionDeAspecto);
		await expect.element(page.getByRole('radio', { name: 'Oscuro' })).toBeChecked();
	});

	it('no mueve el foco al elegir', async () => {
		render(SeleccionDeAspecto);
		const radio = page.getByRole('radio', { name: 'Oscuro' });
		await radio.click();
		expect(radio.element()).toBe(document.activeElement);
	});

	it('con título muestra el encabezado', async () => {
		render(SeleccionDeAspecto, { mostrarTitulo: true });
		await expect.element(page.getByRole('heading', { name: 'Aspecto' })).toBeInTheDocument();
	});

	it('sin título esconde el encabezado y nombra la sección con el mismo texto', async () => {
		render(SeleccionDeAspecto, { mostrarTitulo: false });
		await expect.element(page.getByRole('heading', { name: 'Aspecto' })).not.toBeInTheDocument();
		await expect.element(page.getByRole('region', { name: 'Aspecto' })).toBeInTheDocument();
	});
});
