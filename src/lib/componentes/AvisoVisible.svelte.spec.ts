import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { avisar, obtenerAvisoVisible, resetearAvisoVisible } from '$lib/a11y/avisar.svelte';
import AvisoVisible from './AvisoVisible.svelte';

let main: HTMLElement;

beforeEach(() => {
	vi.useFakeTimers();
	resetearAvisoVisible();
	main = document.createElement('main');
	document.body.append(main);
});

afterEach(() => {
	vi.clearAllTimers();
	vi.useRealTimers();
	resetearAvisoVisible();
	document.body.innerHTML = '';
});

describe('AvisoVisible', () => {
	it('muestra el mensaje con aria-hidden', async () => {
		avisar('Cambios guardados.');
		await render(AvisoVisible, { target: main });
		await expect.element(page.getByText('Cambios guardados.')).toBeInTheDocument();

		const tarjeta = main.querySelector('p');
		expect(tarjeta?.textContent).toBe('Cambios guardados.');
		expect(tarjeta?.getAttribute('aria-hidden')).toBe('true');
	});

	it('se limpia solo a los cuatro segundos si es un éxito', async () => {
		avisar('Cambios guardados.');
		await render(AvisoVisible, { target: main });
		await expect.element(page.getByText('Cambios guardados.')).toBeInTheDocument();

		await vi.advanceTimersByTimeAsync(3999);
		expect(obtenerAvisoVisible()?.mensaje).toBe('Cambios guardados.');
		await vi.advanceTimersByTimeAsync(1);
		expect(obtenerAvisoVisible()).toBeNull();
	});

	it('se limpia solo a los ocho segundos si es un error', async () => {
		avisar('No se pudo guardar.', 'error');
		await render(AvisoVisible, { target: main });
		await expect.element(page.getByText('No se pudo guardar.')).toBeInTheDocument();

		await vi.advanceTimersByTimeAsync(7999);
		expect(obtenerAvisoVisible()?.tipo).toBe('error');
		await vi.advanceTimersByTimeAsync(1);
		expect(obtenerAvisoVisible()).toBeNull();
	});

	it('no tiene violaciones de accesibilidad', async () => {
		vi.useRealTimers();
		avisar('Aviso de prueba.');
		await render(AvisoVisible, { target: main });
		await expect.element(page.getByText('Aviso de prueba.')).toBeInTheDocument();

		expect((await axe.run(document.body)).violations).toEqual([]);
	});
});
