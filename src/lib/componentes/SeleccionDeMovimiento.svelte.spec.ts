import '../../app.css';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { CLAVE_QUITAR_ANIMACIONES } from '$lib/aspecto/movimiento';
import { M } from '$lib/mensajes/ui';
import { AJUSTES } from '$lib/preferencias/ajustes';
import { esperar } from '$lib/pruebas/esperar';
import { sonido } from '$lib/sonido/sonido';
import SeleccionDeMovimiento from './SeleccionDeMovimiento.svelte';

function radio(name: string) {
	return page.getByRole('radio', { name, exact: true });
}

afterEach(() => {
	localStorage.clear();
	document.documentElement.removeAttribute('data-movimiento');
	vi.restoreAllMocks();
});

describe('SeleccionDeMovimiento', () => {
	it('muestra las tres opciones con su leyenda y sus descripciones', async () => {
		render(SeleccionDeMovimiento);

		await expect
			.element(page.getByRole('group', { name: M.ajustes.movimiento.leyenda }))
			.toBeInTheDocument();
		await expect.element(radio(M.ajustes.movimiento.sistemaEtiqueta)).toBeInTheDocument();
		await expect.element(radio(M.ajustes.movimiento.activadasEtiqueta)).toBeInTheDocument();
		await expect.element(radio(M.ajustes.movimiento.desactivadasEtiqueta)).toBeInTheDocument();
		expect(document.getElementById('animaciones-sistema-descripcion')?.textContent).toBe(
			M.ajustes.movimiento.sistemaDescripcion
		);
		expect(document.getElementById('animaciones-activadas-descripcion')?.textContent).toBe(
			M.ajustes.movimiento.activadasDescripcion
		);
		expect(document.getElementById('animaciones-desactivadas-descripcion')?.textContent).toBe(
			M.ajustes.movimiento.desactivadasDescripcion
		);
	});

	it('arranca con Activadas marcada de fábrica y cada radio mide 44 píxeles', async () => {
		render(SeleccionDeMovimiento);

		await expect.element(radio(M.ajustes.movimiento.activadasEtiqueta)).toBeChecked();
		await expect.element(radio(M.ajustes.movimiento.sistemaEtiqueta)).not.toBeChecked();
		for (const entrada of document.querySelectorAll('input[type="radio"]')) {
			const rect = entrada.getBoundingClientRect();
			expect(rect.width).toBeGreaterThanOrEqual(44);
			expect(rect.height).toBeGreaterThanOrEqual(44);
		}
	});

	it('respeta la preferencia vieja marcando Desactivadas', async () => {
		localStorage.setItem(CLAVE_QUITAR_ANIMACIONES, 'true');
		render(SeleccionDeMovimiento);

		await expect.element(radio(M.ajustes.movimiento.desactivadasEtiqueta)).toBeChecked();
	});

	it.each([
		['sistema', M.ajustes.movimiento.sistemaEtiqueta, 'activo'],
		['activadas', M.ajustes.movimiento.activadasEtiqueta, 'activo'],
		['desactivadas', M.ajustes.movimiento.desactivadasEtiqueta, 'quieto']
	] as const)('al elegir %s guarda, aplica, suena y anuncia', async (valor, etiqueta, estado) => {
		const region = document.createElement('div');
		region.id = 'live-polite';
		document.body.appendChild(region);
		const reproducir = vi.spyOn(sonido, 'reproducir');
		try {
			localStorage.setItem(CLAVE_QUITAR_ANIMACIONES, 'true');
			localStorage.setItem(
				AJUSTES.animaciones.clave,
				valor === 'sistema' ? 'desactivadas' : 'sistema'
			);
			render(SeleccionDeMovimiento);
			await radio(etiqueta).click();

			expect(localStorage.getItem(AJUSTES.animaciones.clave)).toBe(valor);
			expect(localStorage.getItem(CLAVE_QUITAR_ANIMACIONES)).toBeNull();
			expect(document.documentElement.getAttribute('data-movimiento')).toBe(estado);
			expect(reproducir).toHaveBeenCalledWith('ajuste');
			await esperar(() => {
				expect(region.textContent).toBe(M.ajustes.movimiento.anunciado(etiqueta));
			});
		} finally {
			region.remove();
		}
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(SeleccionDeMovimiento);

		expect((await axe.run(document.body)).violations).toEqual([]);
	});
});
