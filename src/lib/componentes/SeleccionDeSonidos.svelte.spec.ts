import '../../app.css';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { obtenerAvisoVisible, resetearAvisoVisible } from '$lib/a11y/avisar.svelte';
import { M } from '$lib/mensajes/ui';
import { AJUSTES } from '$lib/preferencias/ajustes';
import { esperar } from '$lib/pruebas/esperar';
import { sonido } from '$lib/sonido/sonido';
import SeleccionDeSonidos from './SeleccionDeSonidos.svelte';

function propiedades(sonidos = true) {
	return {
		sonidos,
		onGuardarAjustes: vi.fn()
	};
}

beforeEach(() => {
	localStorage.clear();
	resetearAvisoVisible();
});

afterEach(() => {
	vi.restoreAllMocks();
});

describe('SeleccionDeSonidos', () => {
	it('guarda el estado de los sonidos y no anuncia', async () => {
		const props = propiedades();
		const habilitar = vi.spyOn(sonido, 'habilitar');
		render(SeleccionDeSonidos, props);

		await page.getByRole('switch', { name: 'Sonidos de la app', exact: true }).click();

		expect(props.onGuardarAjustes).toHaveBeenCalledWith({ sonidos: false });
		expect(habilitar).toHaveBeenCalledExactlyOnceWith(false);
		expect(obtenerAvisoVisible()).toBeNull();
	});

	it('al encender habilita el sonido y suena la muestra ajuste', async () => {
		const props = propiedades(false);
		const habilitar = vi.spyOn(sonido, 'habilitar');
		const reproducir = vi.spyOn(sonido, 'reproducir');
		render(SeleccionDeSonidos, props);

		await page.getByRole('switch', { name: 'Sonidos de la app', exact: true }).click();

		expect(props.onGuardarAjustes).toHaveBeenCalledWith({ sonidos: true });
		expect(habilitar).toHaveBeenCalledExactlyOnceWith(true);
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('ajuste');
		expect(obtenerAvisoVisible()).toBeNull();
	});

	it('al soltar el volumen guarda el nivel y suena la muestra guardado', async () => {
		const muestra = vi.spyOn(sonido, 'muestra');
		render(SeleccionDeSonidos, propiedades());

		const entrada = document.querySelector('input[type="range"]') as HTMLInputElement;
		entrada.value = '40';
		entrada.dispatchEvent(new Event('input', { bubbles: true }));
		expect(muestra).not.toHaveBeenCalled();
		entrada.dispatchEvent(new Event('change', { bubbles: true }));

		expect(localStorage.getItem(AJUSTES.efectos.volumen.clave)).toBe('0.4');
		expect(muestra).toHaveBeenCalledExactlyOnceWith('guardado');
	});

	it('al elegir Papel y madera guarda el tema, despierta los sonidos, oye la muestra y anuncia', async () => {
		const region = document.createElement('div');
		region.id = 'live-polite';
		document.body.appendChild(region);
		const despertar = vi.spyOn(sonido, 'despertar');
		const muestra = vi.spyOn(sonido, 'muestra');
		try {
			render(SeleccionDeSonidos, propiedades());
			await expect
				.element(page.getByRole('radio', { name: 'Repostería', exact: true }))
				.toBeChecked();
			await page.getByRole('radio', { name: 'Papel y madera', exact: true }).click();

			expect(localStorage.getItem(AJUSTES.efectos.tema.clave)).toBe('papel');
			expect(despertar).toHaveBeenCalledExactlyOnceWith();
			expect(muestra).toHaveBeenCalledExactlyOnceWith('guardado');
			await esperar(() => {
				expect(region.textContent).toBe(
					M.ajustes.temaDeSonidos.anunciado(M.ajustes.temaDeSonidos.papelEtiqueta)
				);
			});
		} finally {
			region.remove();
		}
	});

	it('da al interruptor de sonidos un área de toque de 44 píxeles', async () => {
		render(SeleccionDeSonidos, propiedades());
		const rect = page
			.getByRole('switch', { name: 'Sonidos de la app', exact: true })
			.element()
			.getBoundingClientRect();
		expect(rect.width).toBeGreaterThanOrEqual(44);
		expect(rect.height).toBeGreaterThanOrEqual(44);
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(SeleccionDeSonidos, propiedades());
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('con la letra al 200 % no se sale de un contenedor de 400 px', () => {
		const raiz = document.documentElement;
		const letraAnterior = raiz.style.fontSize;
		try {
			raiz.style.fontSize = '200%';
			const vista = render(SeleccionDeSonidos, propiedades());
			vista.container.style.width = '400px';
			const bordeDerecho = vista.container.getBoundingClientRect().right;
			for (const elemento of vista.container.querySelectorAll('*')) {
				expect(elemento.getBoundingClientRect().right).toBeLessThanOrEqual(bordeDerecho);
			}
			const izquierda = vista.container.querySelector('.izquierda') as HTMLElement;
			const derecha = vista.container.querySelector('.derecha') as HTMLElement;
			expect(derecha.getBoundingClientRect().top).toBeGreaterThanOrEqual(
				izquierda.getBoundingClientRect().bottom
			);
		} finally {
			raiz.style.fontSize = letraAnterior;
		}
	});
});
