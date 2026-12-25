import '../../app.css';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { M } from '$lib/mensajes/ui';
import { EVENTOS_DE_INTERFAZ } from '$lib/sonido/eventos';
import { sonido } from '$lib/sonido/sonido';
import MuestraDeSonidos from './MuestraDeSonidos.svelte';

afterEach(() => {
	vi.restoreAllMocks();
	sonido.habilitar(false);
});

describe('MuestraDeSonidos', () => {
	it('muestra 24 botones en orden y cada uno oye su evento con los sonidos apagados', async () => {
		sonido.habilitar(false);
		const muestra = vi.spyOn(sonido, 'muestra');
		const vista = render(MuestraDeSonidos);
		const botones = [...vista.container.querySelectorAll('button')];
		expect(botones).toHaveLength(24);
		expect(M.ajustes.nombresDeSonidos.map(({ evento }) => evento)).toEqual([
			...EVENTOS_DE_INTERFAZ
		]);
		expect(botones.map((boton) => boton.textContent?.trim())).toEqual(
			M.ajustes.nombresDeSonidos.map(({ nombre }) => nombre)
		);
		for (const [indice, { evento }] of M.ajustes.nombresDeSonidos.entries()) {
			await botones[indice].click();
			expect(muestra).toHaveBeenNthCalledWith(indice + 1, evento);
		}
	});

	it('tiene una sección con h2 y una lista sin viñetas', () => {
		const vista = render(MuestraDeSonidos);
		const seccion = vista.container.querySelector('section');
		const h2 = vista.container.querySelector('h2');
		const lista = vista.container.querySelector('ul');
		expect(seccion?.getAttribute('aria-labelledby')).toBe(h2?.id);
		expect(h2?.textContent).toBe(M.ajustes.escucharSonidos);
		expect(lista?.getAttribute('role')).toBe('list');
		expect(vista.container.querySelectorAll('li')).toHaveLength(24);
	});

	it('cada botón mide 44 por 44 o más', () => {
		const vista = render(MuestraDeSonidos);
		for (const boton of vista.container.querySelectorAll('button')) {
			const rect = boton.getBoundingClientRect();
			expect(rect.width, boton.textContent ?? '').toBeGreaterThanOrEqual(44);
			expect(rect.height, boton.textContent ?? '').toBeGreaterThanOrEqual(44);
		}
	});

	it('los dos botones de una fila miden el mismo alto con dos renglones en uno', () => {
		const vista = render(MuestraDeSonidos);
		vista.container.style.width = '368px';
		const botones = [...vista.container.querySelectorAll('button')];
		const nombres = M.ajustes.nombresDeSonidos;
		const cambio = botones[nombres.findIndex(({ evento }) => evento === 'seccion')];
		const nuevo = botones[nombres.findIndex(({ evento }) => evento === 'nuevo')];
		expect(cambio.textContent?.trim()).toBe('Cambio de sección');
		expect(nuevo.textContent?.trim()).toBe('Algo nuevo');
		expect(cambio.getBoundingClientRect().height).toBe(nuevo.getBoundingClientRect().height);
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(MuestraDeSonidos);
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('con la letra al 200 % no se sale de un contenedor de 400 px', () => {
		const raiz = document.documentElement;
		const letraAnterior = raiz.style.fontSize;
		try {
			raiz.style.fontSize = '200%';
			const vista = render(MuestraDeSonidos);
			vista.container.style.width = '400px';
			const bordeDerecho = vista.container.getBoundingClientRect().right;
			for (const elemento of vista.container.querySelectorAll('*')) {
				expect(elemento.getBoundingClientRect().right).toBeLessThanOrEqual(bordeDerecho);
			}
		} finally {
			raiz.style.fontSize = letraAnterior;
		}
	});
});
