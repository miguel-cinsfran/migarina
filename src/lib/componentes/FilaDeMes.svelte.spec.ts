import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import axe from 'axe-core';
import { M } from '$lib/mensajes/ui';
import { sonido } from '$lib/sonido/sonido';
import FilaDeMes from './FilaDeMes.svelte';

const sinRegion = { rules: { region: { enabled: false } } };

describe('FilaDeMes', () => {
	it('conserva el nombre de hoy, data-abre y el sonido al abrir', async () => {
		const reproducir = vi.spyOn(sonido, 'reproducir');
		render(FilaDeMes, {
			titulo: 'Diciembre',
			vendido: '$200.00',
			ganancia: '$80.00',
			destino: '/ventas/2026-12',
			proporcion: 1
		});

		const nombre = M.ajustes.nombreDeFila('Diciembre', M.ventas.fila('$200.00', '$80.00'));
		const boton = page.getByRole('button', { name: nombre }).element() as HTMLElement;
		expect(boton.getAttribute('data-abre')).toBe('/ventas/2026-12');
		expect(boton.getBoundingClientRect().height).toBeGreaterThanOrEqual(56);
		const sinNavegar = (evento: Event) => evento.preventDefault();
		boton.addEventListener('click', sinNavegar);
		await boton.click();
		boton.removeEventListener('click', sinNavegar);
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('abrir');
		reproducir.mockRestore();
	});

	it('mide la barra según la proporción y la esconde con un solo mes', () => {
		const contenedor = document.createElement('div');
		contenedor.style.width = '320px';
		document.body.appendChild(contenedor);
		try {
			const vista = render(
				FilaDeMes,
				{
					titulo: 'Noviembre',
					vendido: '$600.00',
					ganancia: '-$50.00',
					destino: '/ventas/2026-11',
					proporcion: 0.5
				},
				{ baseElement: contenedor }
			);
			const boton = contenedor.querySelector('button') as HTMLElement;
			const barra = boton.querySelector('.barra') as HTMLElement;
			expect(barra).toBeTruthy();
			expect(barra.closest('[aria-hidden="true"]')).toBeTruthy();
			expect(barra.getBoundingClientRect().height).toBeCloseTo(8, 1);
			expect(barra.getBoundingClientRect().width).toBeCloseTo(
				boton.querySelector('.textos')!.getBoundingClientRect().width / 2,
				1
			);
			expect(boton.textContent).toContain('-$50.00');
			expect(boton.scrollWidth).toBeLessThanOrEqual(boton.clientWidth);
			const sonda = document.createElement('span');
			sonda.style.color = 'var(--color-accent)';
			document.body.appendChild(sonda);
			expect(getComputedStyle(barra).backgroundColor).toBe(getComputedStyle(sonda).backgroundColor);
			sonda.remove();
			vista.unmount();

			render(
				FilaDeMes,
				{
					titulo: 'Octubre',
					vendido: '$450.00',
					ganancia: '$0.00',
					destino: '/ventas/2026-10'
				},
				{ baseElement: contenedor }
			);
			expect(contenedor.querySelector('.barra')).toBeNull();
		} finally {
			contenedor.remove();
		}
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(FilaDeMes, {
			titulo: 'Diciembre',
			vendido: '$200.00',
			ganancia: '$80.00',
			destino: '/ventas/2026-12',
			proporcion: 0.5
		});
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
