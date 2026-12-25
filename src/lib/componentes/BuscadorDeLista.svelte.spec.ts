import { createRawSnippet, tick } from 'svelte';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import BuscadorDeLista from './BuscadorDeLista.svelte';

const etiqueta = 'Buscar ingrediente';
const cantidad = (n: number) => `${n} ${n === 1 ? 'ingrediente' : 'ingredientes'}.`;
const sinResultados = (consulta: string) => `Ningún ingrediente coincide con ${consulta}.`;

const lista = createRawSnippet<[unknown[]]>((filtrados) => {
	const dibujar = (element: Element) => {
		element.innerHTML = filtrados()
			.map((nombre) => `<li>${String(nombre)}</li>`)
			.join('');
	};
	return {
		render: () => '<ul></ul>',
		setup: (element) => {
			dibujar(element);
			const actualizar = () => dibujar(element);
			document.addEventListener('input', actualizar);
			return () => document.removeEventListener('input', actualizar);
		}
	};
});

const nueve = [
	'Azúcar morena',
	'Harina',
	'Pan de muerto',
	'Leche',
	'Mantequilla',
	'Café',
	'Sal',
	'Cacao',
	'Vainilla'
];

function propiedades(elementos: string[]) {
	return {
		elementos,
		nombreDe: (elemento: unknown) => String(elemento),
		etiqueta,
		cantidad,
		sinResultados,
		identificador: 'buscar-prueba',
		lista
	};
}

function regionPolite(): HTMLElement {
	document.body.insertAdjacentHTML(
		'beforeend',
		'<div id="live-polite" class="sr-only" aria-live="polite" aria-atomic="true"></div>'
	);
	return document.getElementById('live-polite') as HTMLElement;
}

const educada = () => document.getElementById('live-polite') as HTMLElement;

beforeEach(() => {
	vi.useFakeTimers();
	regionPolite();
});

afterEach(() => {
	vi.clearAllTimers();
	vi.useRealTimers();
	document.body.innerHTML = '';
});

describe('BuscadorDeLista', () => {
	it('con 8 elementos dibuja la lista y ningún campo', async () => {
		render(BuscadorDeLista, propiedades(nueve.slice(0, 8)));

		expect(page.getByRole('searchbox').elements()).toHaveLength(0);
		expect(document.querySelectorAll('li')).toHaveLength(8);
	});

	it('con 9 elementos dibuja la lista y el campo', async () => {
		render(BuscadorDeLista, propiedades(nueve));

		await expect.element(page.getByRole('searchbox', { name: etiqueta })).toBeInTheDocument();
		expect(document.querySelectorAll('li')).toHaveLength(9);
	});

	it('al escribir azu quedan solo los que coinciden', async () => {
		render(BuscadorDeLista, propiedades(nueve));
		await page.getByRole('searchbox', { name: etiqueta }).fill('azu');
		await tick();

		expect([...document.querySelectorAll('li')].map((fila) => fila.textContent)).toEqual([
			'Azúcar morena'
		]);
	});

	it('anuncia la cantidad 700 ms después de la última tecla', async () => {
		const region = educada();
		render(BuscadorDeLista, propiedades(nueve));
		await page.getByRole('searchbox', { name: etiqueta }).fill('azu');

		vi.advanceTimersByTime(699);
		expect(region.textContent).toBe('');
		vi.advanceTimersByTime(51);
		expect(region.textContent).toBe('1 ingrediente.');
	});

	it('al dejar el campo vacío después de escribir no anuncia nada a los 700 ms', async () => {
		const region = educada();
		render(BuscadorDeLista, propiedades(nueve));
		const campo = page.getByRole('searchbox', { name: etiqueta });
		await campo.fill('azu');
		await campo.fill('');

		vi.advanceTimersByTime(700);
		vi.advanceTimersByTime(50);
		expect(region.textContent).toBe('');
	});

	it('sin resultados muestra el párrafo y anuncia sinResultados', async () => {
		const region = educada();
		render(BuscadorDeLista, propiedades(nueve));
		await page.getByRole('searchbox', { name: etiqueta }).fill('zzz');

		await expect.element(page.getByText(sinResultados('zzz'))).toBeInTheDocument();
		expect(document.querySelectorAll('li')).toHaveLength(0);
		vi.advanceTimersByTime(750);
		expect(region.textContent).toBe(sinResultados('zzz'));
	});

	it('el campo se oye una sola vez con el nombre de la etiqueta', async () => {
		render(BuscadorDeLista, propiedades(nueve));

		const campo = page.getByRole('searchbox', { name: etiqueta });
		await expect.element(campo).toHaveAttribute('enterkeyhint', 'search');
		const rotulo = document.getElementById('buscar-prueba-etiqueta');
		expect(rotulo?.getAttribute('for')).toBe('buscar-prueba');
		expect(rotulo?.getAttribute('aria-hidden')).toBe('true');
		expect(campo.element().getAttribute('aria-labelledby')).toBe('buscar-prueba-etiqueta');
	});

	it('no tiene violaciones de accesibilidad', async () => {
		vi.useRealTimers();
		const marco = document.createElement('main');
		document.body.append(marco);
		render(BuscadorDeLista, { target: marco, props: propiedades(nueve) });

		expect((await axe.run(document.body)).violations).toEqual([]);
	});
});
