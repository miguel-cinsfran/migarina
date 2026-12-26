import '../../app.css';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { obtenerAvisoVisible, resetearAvisoVisible } from '$lib/a11y/avisar.svelte';
import { M } from '$lib/mensajes/ui';
import { AJUSTES } from '$lib/preferencias/ajustes';
import { musica } from '$lib/sonido/musica';
import { sonido } from '$lib/sonido/sonido';
import AjustesDeMusica from './AjustesDeMusica.svelte';

beforeEach(() => {
	localStorage.clear();
	resetearAvisoVisible();
	vi.spyOn(musica, 'activar').mockImplementation((valor: boolean) => {
		AJUSTES.musica.activada.guardar(valor);
	});
	vi.spyOn(musica, 'cambiarVolumen').mockImplementation((valor: number) => {
		AJUSTES.musica.volumen.guardar(valor);
	});
});

afterEach(() => {
	vi.restoreAllMocks();
});

function interruptor() {
	return page.getByRole('switch', { name: M.ajustes.musica.interruptor, exact: true });
}

function deslizador() {
	return page.getByRole('slider', { name: M.ajustes.musica.volumen, exact: true });
}

describe('AjustesDeMusica', () => {
	it('muestra los valores de fábrica en un solo bloque y en orden', async () => {
		render(AjustesDeMusica);

		expect(document.querySelectorAll('.ajustes .bloque')).toHaveLength(1);
		const controles = [
			...document.querySelectorAll('button[role="switch"], input[type="range"]')
		].map((nodo) => nodo.getAttribute('aria-label'));
		expect(controles).toEqual([M.ajustes.musica.interruptor, M.ajustes.musica.volumen]);
		await expect.element(interruptor()).toHaveAttribute('aria-checked', 'true');
		expect(deslizador().element().getAttribute('step')).toBe('5');
		expect(deslizador().element().getAttribute('aria-valuetext')).toBe('15 %');
		expect(document.querySelector('.valor')?.textContent).toBe('15 %');
	});

	it('el interruptor llama a musica.activar sin aviso ni sonido de ajuste y deja el deslizador visible', async () => {
		const reproducir = vi.spyOn(sonido, 'reproducir');
		const muestra = vi.spyOn(sonido, 'muestra');
		render(AjustesDeMusica);

		await interruptor().click();

		expect(musica.activar).toHaveBeenCalledExactlyOnceWith(false);
		expect(localStorage.getItem(AJUSTES.musica.activada.clave)).toBe('0');
		expect(obtenerAvisoVisible()).toBeNull();
		expect(reproducir).not.toHaveBeenCalled();
		expect(muestra).not.toHaveBeenCalled();
		await expect.element(interruptor()).toHaveAttribute('aria-checked', 'false');
		await expect.element(deslizador()).toBeInTheDocument();

		await interruptor().click();
		expect(musica.activar).toHaveBeenLastCalledWith(true);
		expect(localStorage.getItem(AJUSTES.musica.activada.clave)).toBe('1');
	});

	it('mover el deslizador llama a musica.cambiarVolumen en vivo y al soltarlo', async () => {
		render(AjustesDeMusica);
		const entrada = document.querySelector('input[type="range"]') as HTMLInputElement;

		entrada.value = '30';
		entrada.dispatchEvent(new Event('input', { bubbles: true }));
		await expect.element(page.getByText('30 %')).toBeInTheDocument();
		expect(musica.cambiarVolumen).toHaveBeenCalledExactlyOnceWith(0.3);

		entrada.dispatchEvent(new Event('change', { bubbles: true }));
		expect(musica.cambiarVolumen).toHaveBeenCalledTimes(2);
		expect(musica.cambiarVolumen).toHaveBeenLastCalledWith(0.3);
		expect(localStorage.getItem(AJUSTES.musica.volumen.clave)).toBe('0.3');
	});

	it('lee los ajustes guardados al montar', async () => {
		localStorage.setItem(AJUSTES.musica.activada.clave, '0');
		localStorage.setItem(AJUSTES.musica.volumen.clave, '0.4');
		render(AjustesDeMusica);

		await expect.element(interruptor()).toHaveAttribute('aria-checked', 'false');
		expect(deslizador().element().getAttribute('aria-valuetext')).toBe('40 %');
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(AjustesDeMusica);

		expect((await axe.run(document.querySelector('.ajustes') as HTMLElement)).violations).toEqual(
			[]
		);
	});
});
