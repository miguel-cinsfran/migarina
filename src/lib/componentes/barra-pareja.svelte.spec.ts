import '../../app.css';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import BarraDePestanas from './BarraDePestanas.svelte';

afterEach(async () => {
	document.documentElement.removeAttribute('data-tema');
	document.documentElement.style.removeProperty('font-size');
	await page.viewport(414, 896);
});

describe('barra de secciones en pareja', () => {
	it.each([400, 360, 320])(
		'en alto contraste a %i px los cinco nombres entran en un solo renglón',
		async (ancho) => {
			document.documentElement.setAttribute('data-tema', 'contraste');
			await page.viewport(ancho, 896);
			render(BarraDePestanas);
			await document.fonts.ready;

			const botones = Array.from(document.querySelectorAll('button'));
			expect(botones).toHaveLength(5);
			botones.forEach((boton) => {
				const etiqueta = boton.querySelector('.etiqueta') as HTMLElement;
				const renglon = parseFloat(getComputedStyle(boton).lineHeight);
				expect(etiqueta.getBoundingClientRect().height).toBeLessThanOrEqual(renglon + 1);
			});
		}
	);

	it.each(['claro', 'oscuro', 'contraste'])(
		'en el tema %s los cinco botones miden el mismo alto con letra de fábrica y grande',
		async (tema) => {
			document.documentElement.setAttribute('data-tema', tema);
			await page.viewport(400, 896);
			render(BarraDePestanas);
			await document.fonts.ready;

			for (const tamano of ['', '200%']) {
				document.documentElement.style.fontSize = tamano;
				const alturas = Array.from(document.querySelectorAll('button')).map(
					(boton) => boton.getBoundingClientRect().height
				);
				expect(Math.max(...alturas) - Math.min(...alturas)).toBeLessThanOrEqual(1);
			}
		}
	);

	it.each([360, 320])(
		'en alto contraste a %i px conserva el borde superior, el área de toque y el foco entero',
		async (ancho) => {
			document.documentElement.setAttribute('data-tema', 'contraste');
			await page.viewport(ancho, 896);
			render(BarraDePestanas);
			await document.fonts.ready;

			Array.from(document.querySelectorAll('button')).forEach((boton) => {
				const estilo = getComputedStyle(boton);
				const rect = boton.getBoundingClientRect();
				expect(estilo.borderTopWidth).toBe('3px');
				expect(estilo.borderRightWidth).toBe('0px');
				expect(estilo.borderBottomWidth).toBe('0px');
				expect(estilo.borderLeftWidth).toBe('0px');
				expect(rect.width).toBeGreaterThanOrEqual(44);
				expect(rect.height).toBeGreaterThanOrEqual(44);
				expect(rect.left).toBeGreaterThanOrEqual(4);
				expect(rect.right).toBeLessThanOrEqual(window.innerWidth - 4);
			});
		}
	);

	it('a 320 px las cinco etiquetas entran sin cortarse', async () => {
		await page.viewport(320, 896);
		render(BarraDePestanas);
		await document.fonts.ready;

		Array.from(document.querySelectorAll('button')).forEach((boton) => {
			const etiqueta = boton.querySelector('.etiqueta') as HTMLElement;
			expect(etiqueta.scrollWidth).toBeLessThanOrEqual(boton.clientWidth + 1);
			expect(etiqueta.getBoundingClientRect().right).toBeLessThanOrEqual(
				boton.getBoundingClientRect().right + 1
			);
		});
	});

	it.each([360, 320])(
		'con la letra al doble a %i px la barra no desborda a lo ancho',
		async (ancho) => {
			document.documentElement.style.fontSize = '200%';
			await page.viewport(ancho, 896);
			render(BarraDePestanas);
			await document.fonts.ready;

			const nav = document.querySelector('nav') as HTMLElement;
			expect(nav.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
			expect(nav.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth);
		}
	);
});
