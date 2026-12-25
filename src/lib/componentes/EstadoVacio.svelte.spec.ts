import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import EstadoVacio from './EstadoVacio.svelte';

afterEach(() => {
	localStorage.clear();
});

describe('EstadoVacio', () => {
	it('muestra el texto del estado vacío', async () => {
		render(EstadoVacio, { texto: 'No hay recetas. Agrega la primera con el formulario.' });

		await expect
			.element(page.getByText('No hay recetas. Agrega la primera con el formulario.'))
			.toBeInTheDocument();
		expect(document.querySelector('p')?.textContent).toBe(
			'No hay recetas. Agrega la primera con el formulario.'
		);
	});

	it('oculta el dibujo al lector', () => {
		render(EstadoVacio, { texto: 'No hay recetas.' });

		const dibujo = document.querySelector('svg.gata');
		expect(dibujo?.getAttribute('aria-hidden')).toBe('true');
		expect(dibujo?.getAttribute('focusable')).toBe('false');
	});

	it('sin Miga muestra solo la frase, sin dibujo', () => {
		localStorage.setItem('mostrar-miga', '0');
		render(EstadoVacio, { texto: 'No hay recetas.' });

		expect(document.querySelector('svg.gata')).toBeNull();
		expect(document.querySelector('p')?.textContent).toBe('No hay recetas.');
	});

	it('con conMiga falso muestra el texto sin dibujo aunque Miga esté activa', () => {
		const crearSVG = vi.spyOn(document, 'createElementNS');
		try {
			render(EstadoVacio, { texto: 'No hay recetas.', conMiga: false });
			expect(document.querySelector('svg.gata')).toBeNull();
			expect(document.querySelector('p')?.textContent).toBe('No hay recetas.');
			expect(crearSVG).not.toHaveBeenCalled();
		} finally {
			crearSVG.mockRestore();
		}
	});

	it('sin Miga no llega a montar el dibujo', () => {
		localStorage.setItem('mostrar-miga', '0');
		const crearSVG = vi.spyOn(document, 'createElementNS');
		try {
			render(EstadoVacio, { texto: 'No hay recetas.' });
			expect(document.querySelector('svg.gata')).toBeNull();
			expect(crearSVG).not.toHaveBeenCalled();
		} finally {
			crearSVG.mockRestore();
		}
	});

	it('no tiene violaciones de accesibilidad', async () => {
		const vista = render(EstadoVacio, { texto: 'No hay recetas.' });
		const principal = document.createElement('main');
		document.body.appendChild(principal);
		principal.appendChild(vista.container);

		expect((await axe.run(principal)).violations).toEqual([]);
	});
});
