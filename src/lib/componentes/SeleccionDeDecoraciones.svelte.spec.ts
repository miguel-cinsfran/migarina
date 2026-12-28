import '../../app.css';
import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import type { DecoracionGuardada } from '$lib/datos/db';
import type { Moneda } from '$lib/dominio/tipos';
import SeleccionDeDecoraciones from './SeleccionDeDecoraciones.svelte';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };
const decoraciones: DecoracionGuardada[] = [
	{ id: 'crema', nombre: 'Crema', precioCentavos: 3500, creadoEn: 1 },
	{ id: 'cerezas', nombre: 'Cerezas', precioCentavos: 2000, creadoEn: 2 }
];

describe('SeleccionDeDecoraciones', () => {
	it('sin catálogo avisa y ofrece guardar un extra nuevo', async () => {
		render(SeleccionDeDecoraciones, { decoraciones: [], marcadas: [], moneda, onCambiar: vi.fn() });

		await expect
			.element(page.getByRole('heading', { level: 2, name: 'Guardados' }))
			.toBeInTheDocument();
		await expect
			.element(page.getByText('Lo que se usa en varias recetas se guarda una vez y se marca aquí.'))
			.toBeInTheDocument();
		const enlace = page.getByRole('link', { name: 'Guardar un extra nuevo' });
		await expect.element(enlace).toHaveAttribute('href', '/decoraciones/nueva');
		expect(enlace.element().classList.contains('boton-secundario')).toBe(true);
	});

	it('con catálogo termina con el enlace secundario para guardar un extra nuevo', async () => {
		render(SeleccionDeDecoraciones, {
			decoraciones,
			marcadas: [],
			moneda,
			onCambiar: vi.fn()
		});

		const enlace = page.getByRole('link', { name: 'Guardar un extra nuevo' });
		await expect.element(enlace).toHaveAttribute('href', '/decoraciones/nueva');
		expect(enlace.element().classList.contains('boton-secundario')).toBe(true);
		expect([...document.querySelectorAll('section > *')].at(-1)?.contains(enlace.element())).toBe(
			true
		);
	});

	it('cada casilla nace según las marcadas y llama onCambiar con el id y el valor', async () => {
		const onCambiar = vi.fn();
		render(SeleccionDeDecoraciones, { decoraciones, marcadas: ['crema'], moneda, onCambiar });

		const crema = page.getByRole('checkbox', { name: 'Crema, $35.00 por pieza', exact: true });
		const cerezas = page.getByRole('checkbox', { name: 'Cerezas, $20.00 por pieza', exact: true });
		await expect.element(crema).toBeChecked();
		await expect.element(cerezas).not.toBeChecked();
		await crema.click();
		expect(onCambiar).toHaveBeenCalledWith('crema', false);
		await cerezas.click();
		expect(onCambiar).toHaveBeenCalledWith('cerezas', true);

		const etiqueta = document.querySelector('label[for="decoracion-crema"]');
		expect(etiqueta?.getAttribute('for')).toBe('decoracion-crema');
		// Partida en columnas, la etiqueta sería una segunda parada del lector.
		expect(etiqueta?.getAttribute('aria-hidden')).toBe('true');
		expect(etiqueta?.querySelector('.principal')?.textContent).toBe('Crema');
		expect(etiqueta?.querySelector('.importe')?.textContent).toBe('$35.00');
		expect(etiqueta?.querySelector('.nota')?.textContent).toBe('por pieza');
		const rect = document.getElementById('decoracion-crema')?.getBoundingClientRect();
		expect(rect?.width).toBeGreaterThanOrEqual(44);
		expect(rect?.height).toBeGreaterThanOrEqual(44);
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(SeleccionDeDecoraciones, {
			decoraciones,
			marcadas: ['crema'],
			moneda,
			onCambiar: vi.fn()
		});

		expect((await axe.run(document.body)).violations).toEqual([]);
	});
});
