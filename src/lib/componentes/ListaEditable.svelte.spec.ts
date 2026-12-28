import '../../app.css';
import { createRawSnippet } from 'svelte';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { sonido } from '$lib/sonido/sonido';
import ListaEditable from './ListaEditable.svelte';

type Elemento = { id: string; texto: string };

const sinRegion = { rules: { region: { enabled: false } } };

const elementos: Elemento[] = [
	{ id: 'uno', texto: 'Harina, 600 gramos' },
	{ id: 'dos', texto: 'Huevos, 3 unidades' },
	{ id: 'tres', texto: 'Leche, 0.5 litros' }
];

function formularioDePrueba() {
	return createRawSnippet<[{ id: string }, () => void, () => void]>(
		(elemento, cancelar, cerrar) => ({
			render: () =>
				`<form><input id="campo-${elemento().id}" aria-label="Campo" /><div class="fila-de-botones"><button type="button" data-cancelar>Cancelar</button><button type="submit">Guardar cambios</button></div></form>`,
			setup: (nodo) => {
				nodo.querySelector('[data-cancelar]')?.addEventListener('click', () => cancelar()());
				nodo.addEventListener('submit', (evento) => {
					evento.preventDefault();
					cerrar()();
				});
			}
		})
	);
}

function renglon(nombre: string) {
	return page.getByRole('button', { name: nombre, exact: true });
}

function base(extra: Record<string, unknown> = {}) {
	return {
		elementos,
		textoDe: (elemento: { id: string }) => (elemento as Elemento).texto,
		partesDe: (elemento: { id: string }) => ({
			texto: (elemento as Elemento).texto,
			importe: { valor: '$10.00' }
		}),
		nombreQuitar: (elemento: { id: string }) => `Quitar ${(elemento as Elemento).texto}`,
		alAbrir: (elemento: { id: string }) => `campo-${elemento.id}`,
		alQuitar: vi.fn(),
		alVacia: vi.fn(),
		formulario: formularioDePrueba(),
		...extra
	};
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe('ListaEditable', () => {
	it('sin elementos no deja ninguna lista en la página', () => {
		render(ListaEditable, base({ elementos: [] }));

		expect(document.querySelector('ul, ol')).toBeNull();
	});

	it('el lápiz mide lo mismo con un texto de tres líneas que con uno corto', async () => {
		const largo =
			'Harina integral de trigo con semillas de girasol, ajonjolí y linaza, de la bolsa grande que guardamos en el anaquel alto de la despensa';
		const vista = render(ListaEditable, base({ elementos: [{ id: 'largo', texto: largo }] }));
		vista.container.style.width = '400px';

		const anchoLargo = document
			.querySelector('button[aria-expanded="false"] svg')!
			.getBoundingClientRect().width;
		const altoLargo = document
			.querySelector('button[aria-expanded="false"] svg')!
			.getBoundingClientRect().height;
		const texto = document.querySelector('button[aria-expanded="false"] span')!;
		expect(texto.getBoundingClientRect().height).toBeGreaterThan(
			parseFloat(getComputedStyle(texto).lineHeight) * 2.5
		);

		await vista.rerender(base({ elementos: [{ id: 'corto', texto: 'Harina' }] }));

		const anchoCorto = document
			.querySelector('button[aria-expanded="false"] svg')!
			.getBoundingClientRect().width;
		const altoCorto = document
			.querySelector('button[aria-expanded="false"] svg')!
			.getBoundingClientRect().height;
		expect(anchoLargo).toBeCloseTo(anchoCorto);
		expect(altoLargo).toBeCloseTo(altoCorto);
	});

	it('el nombre accesible del botón es textoDe entero y el texto visible son las partes', async () => {
		render(
			ListaEditable,
			base({
				elementos: [{ id: 'uno', texto: 'Harina, 600 gramos' }],
				textoDe: (elemento: Elemento) => `${elemento.texto} por $10.00`,
				partesDe: () => ({
					texto: 'Harina',
					detalle: '600 gramos',
					importe: { valor: '$10.00', nota: 'por 1 kilo' }
				})
			})
		);
		const boton = page.getByRole('button', { name: 'Harina, 600 gramos por $10.00' });
		await expect.element(boton).toBeInTheDocument();
		const elemento = boton.element();
		expect(elemento.querySelector('.principal')?.textContent).toBe('Harina');
		expect(elemento.querySelector('.detalle')?.textContent).toBe('600 gramos');
		expect(elemento.querySelector('.importe')?.textContent).toBe('$10.00');
		expect(elemento.querySelector('.nota')?.textContent).toBe('por 1 kilo');
	});

	it('cada renglón cerrado es un solo botón con su texto, contraído y sin violaciones', async () => {
		render(ListaEditable, base());
		const botones = await page.getByRole('button').all();
		expect(botones).toHaveLength(3);
		await expect.element(renglon('Harina, 600 gramos')).toHaveAttribute('aria-expanded', 'false');
		await expect.element(renglon('Huevos, 3 unidades')).toHaveAttribute('aria-expanded', 'false');
		const icono = document.querySelector('button[aria-expanded="false"] svg');
		expect(icono?.getAttribute('aria-hidden')).toBe('true');
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('abrir enfoca el primer campo, marca aria-expanded y no tiene violaciones de axe', async () => {
		render(ListaEditable, base());
		const reproducir = vi.spyOn(sonido, 'reproducir');
		await renglon('Harina, 600 gramos').click();

		await expect.element(renglon('Harina, 600 gramos')).toHaveAttribute('aria-expanded', 'true');
		expect(document.activeElement).toBe(document.getElementById('campo-uno'));
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('abrir');
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('Cancelar cierra y devuelve el foco al renglón', async () => {
		render(ListaEditable, base());
		await renglon('Harina, 600 gramos').click();
		const reproducir = vi.spyOn(sonido, 'reproducir');

		await page.getByRole('button', { name: 'Cancelar' }).click();

		const fila = renglon('Harina, 600 gramos');
		await expect.element(fila).toHaveAttribute('aria-expanded', 'false');
		expect(document.activeElement).toBe(fila.element());
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('cancelar');
	});

	it('Guardar cambios cierra y devuelve el foco al renglón', async () => {
		render(ListaEditable, base());
		await renglon('Harina, 600 gramos').click();
		const reproducir = vi.spyOn(sonido, 'reproducir');

		await page.getByRole('button', { name: 'Guardar cambios' }).click();

		const fila = renglon('Harina, 600 gramos');
		await expect.element(fila).toHaveAttribute('aria-expanded', 'false');
		expect(document.activeElement).toBe(fila.element());
		expect(reproducir).not.toHaveBeenCalledWith('cancelar');
	});

	it('el atrás del teléfono cierra y devuelve el foco al renglón', async () => {
		render(ListaEditable, base());
		await renglon('Harina, 600 gramos').click();
		const reproducir = vi.spyOn(sonido, 'reproducir');
		const evento = new CustomEvent('volveratras', { cancelable: true });
		window.dispatchEvent(evento);

		expect(evento.defaultPrevented).toBe(true);
		const fila = renglon('Harina, 600 gramos');
		await expect.element(fila).toHaveAttribute('aria-expanded', 'false');
		expect(document.activeElement).toBe(fila.element());
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('cancelar');
	});

	it('volver a tocar el renglón abierto lo cierra y deja el foco en él', async () => {
		render(ListaEditable, base());
		const fila = renglon('Harina, 600 gramos');
		await fila.click();
		const reproducir = vi.spyOn(sonido, 'reproducir');

		await fila.click();

		await expect.element(fila).toHaveAttribute('aria-expanded', 'false');
		expect(document.activeElement).toBe(fila.element());
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('cancelar');
	});

	it('abrir otro renglón cierra el anterior sin guardar y enfoca el campo nuevo', async () => {
		render(ListaEditable, base());
		await renglon('Harina, 600 gramos').click();
		await renglon('Huevos, 3 unidades').click();

		expect(document.querySelectorAll('form')).toHaveLength(1);
		await expect.element(renglon('Harina, 600 gramos')).toHaveAttribute('aria-expanded', 'false');
		await expect.element(renglon('Huevos, 3 unidades')).toHaveAttribute('aria-expanded', 'true');
		expect(document.activeElement).toBe(document.getElementById('campo-dos'));
	});

	it('quitar el renglón del medio lleva el foco al que ocupó su lugar', async () => {
		const restantes = [elementos[0], elementos[2]];
		const alQuitar = vi.fn(async () => {
			await vista.rerender(base({ elementos: restantes, alQuitar }));
		});
		const vista = render(ListaEditable, base({ alQuitar }));

		await renglon('Huevos, 3 unidades').click();
		await page.getByRole('button', { name: 'Quitar Huevos, 3 unidades' }).click();

		expect(alQuitar).toHaveBeenCalledWith(elementos[1]);
		expect(document.activeElement).toBe(renglon('Leche, 0.5 litros').element());
	});

	it('quitar el último lleva el foco al anterior', async () => {
		const restantes = [elementos[0], elementos[1]];
		const alQuitar = vi.fn(async () => {
			await vista.rerender(base({ elementos: restantes, alQuitar }));
		});
		const vista = render(ListaEditable, base({ alQuitar }));

		await renglon('Leche, 0.5 litros').click();
		await page.getByRole('button', { name: 'Quitar Leche, 0.5 litros' }).click();

		expect(document.activeElement).toBe(renglon('Huevos, 3 unidades').element());
	});

	it('quitar el único llama a alVacia y no deja el foco en body', async () => {
		const alVacia = vi.fn(() => document.getElementById('agregar')?.focus());
		const alQuitar = vi.fn(async () => {
			await vista.rerender(base({ elementos: [], alQuitar, alVacia }));
		});
		const vista = render(ListaEditable, base({ elementos: [elementos[0]], alQuitar, alVacia }));
		document.body.insertAdjacentHTML('beforeend', '<button id="agregar">Agregar</button>');

		await renglon('Harina, 600 gramos').click();
		await page.getByRole('button', { name: 'Quitar Harina, 600 gramos' }).click();

		expect(alVacia).toHaveBeenCalledTimes(1);
		expect(document.activeElement).toBe(document.getElementById('agregar'));
		expect(document.activeElement).not.toBe(document.body);
		document.getElementById('agregar')?.remove();
	});

	it('Quitar no reproduce cancelar', async () => {
		const alQuitar = vi.fn(async () => {
			await vista.rerender(base({ elementos: [], alQuitar }));
		});
		const vista = render(ListaEditable, base({ elementos: [elementos[0]], alQuitar }));
		await renglon('Harina, 600 gramos').click();
		const reproducir = vi.spyOn(sonido, 'reproducir');

		await page.getByRole('button', { name: 'Quitar Harina, 600 gramos' }).click();

		expect(reproducir).not.toHaveBeenCalledWith('cancelar');
	});

	it('con pregunta, Quitar pide confirmación antes de llamar a alQuitar', async () => {
		const alQuitar = vi.fn();
		render(
			ListaEditable,
			base({
				elementos: [elementos[0]],
				alQuitar,
				pregunta: (elemento: Elemento) => `¿Borrar ${elemento.texto}?`
			})
		);
		await renglon('Harina, 600 gramos').click();

		await page.getByRole('button', { name: 'Quitar Harina, 600 gramos' }).click();
		await expect.element(page.getByText('¿Borrar Harina, 600 gramos?')).toBeInTheDocument();
		expect(alQuitar).not.toHaveBeenCalled();

		await page.getByRole('button', { name: 'Sí, borrar' }).click();
		expect(alQuitar).toHaveBeenCalledWith(elementos[0]);
	});

	it('sin puedeQuitar no muestra Quitar al abrir el renglón', async () => {
		render(ListaEditable, base({ elementos: [elementos[0]], puedeQuitar: false }));
		await renglon('Harina, 600 gramos').click();

		expect(page.getByRole('button', { name: 'Quitar Harina, 600 gramos' }).elements()).toEqual([]);
	});

	it('el atrás del teléfono cierra una sola vez si el formulario también lo escucha', async () => {
		const alCancelar = vi.fn();
		const conAtrasPropio = createRawSnippet<[{ id: string }, () => void, () => void]>(
			(elemento, cancelar, cerrar) => ({
				render: () =>
					`<form><input id="campo-${elemento().id}" aria-label="Campo" /><button type="submit">Guardar cambios</button></form>`,
				setup: (nodo) => {
					nodo.addEventListener('submit', (evento) => {
						evento.preventDefault();
						cerrar()();
					});
					const alVolver = () => {
						alCancelar();
						cancelar()();
						window.removeEventListener('volveratras', alVolver);
					};
					window.addEventListener('volveratras', alVolver);
				}
			})
		);
		render(ListaEditable, base({ formulario: conAtrasPropio }));
		await renglon('Harina, 600 gramos').click();
		const reproducir = vi.spyOn(sonido, 'reproducir');

		const evento = new CustomEvent('volveratras', { cancelable: true });
		window.dispatchEvent(evento);

		expect(evento.defaultPrevented).toBe(true);
		expect(alCancelar).toHaveBeenCalledOnce();
		expect(reproducir.mock.calls.filter(([nombre]) => nombre === 'cancelar')).toHaveLength(1);
		await expect.element(renglon('Harina, 600 gramos')).toHaveAttribute('aria-expanded', 'false');
		expect(document.activeElement).toBe(renglon('Harina, 600 gramos').element());
	});

	it('con la pregunta abierta, Cancelar cierra el renglón entero y devuelve el foco', async () => {
		render(
			ListaEditable,
			base({
				elementos: [elementos[0]],
				pregunta: (elemento: Elemento) => `¿Quitar ${elemento.texto}?`
			})
		);
		const fila = renglon('Harina, 600 gramos');
		await fila.click();
		await page.getByRole('button', { name: 'Quitar Harina, 600 gramos' }).click();
		await expect.element(page.getByText('¿Quitar Harina, 600 gramos?')).toBeInTheDocument();

		await page.getByRole('button', { name: 'Cancelar' }).first().click();

		await expect.element(page.getByText('¿Quitar Harina, 600 gramos?')).not.toBeInTheDocument();
		await expect.element(fila).toHaveAttribute('aria-expanded', 'false');
		expect(document.activeElement).toBe(fila.element());
	});

	it('con la pregunta abierta, tocar el renglón cierra el renglón entero y devuelve el foco', async () => {
		render(
			ListaEditable,
			base({
				elementos: [elementos[0]],
				pregunta: (elemento: Elemento) => `¿Quitar ${elemento.texto}?`
			})
		);
		const fila = renglon('Harina, 600 gramos');
		await fila.click();
		await page.getByRole('button', { name: 'Quitar Harina, 600 gramos' }).click();
		await expect.element(page.getByText('¿Quitar Harina, 600 gramos?')).toBeInTheDocument();

		await fila.click();

		await expect.element(page.getByText('¿Quitar Harina, 600 gramos?')).not.toBeInTheDocument();
		await expect.element(fila).toHaveAttribute('aria-expanded', 'false');
		expect(document.activeElement).toBe(fila.element());
	});

	it('abrir otro renglón con la pregunta abierta deja al nuevo sin pregunta y enfoca su campo', async () => {
		render(
			ListaEditable,
			base({
				pregunta: (elemento: Elemento) => `¿Quitar ${elemento.texto}?`
			})
		);
		const primera = renglon('Harina, 600 gramos');
		const segunda = renglon('Huevos, 3 unidades');
		await primera.click();
		await page.getByRole('button', { name: 'Quitar Harina, 600 gramos' }).click();
		await expect.element(page.getByText('¿Quitar Harina, 600 gramos?')).toBeInTheDocument();

		await segunda.click();

		await expect.element(segunda).toHaveAttribute('aria-expanded', 'true');
		await expect.element(primera).toHaveAttribute('aria-expanded', 'false');
		await expect
			.element(page.getByRole('button', { name: 'Quitar Huevos, 3 unidades' }))
			.toBeInTheDocument();
		expect(page.getByText(/¿Quitar /).elements()).toEqual([]);
		expect(document.activeElement).toBe(document.getElementById('campo-dos'));
	});

	it('con la pregunta abierta, un atrás cierra solo la pregunta y otro cierra el renglón', async () => {
		render(
			ListaEditable,
			base({
				elementos: [elementos[0]],
				pregunta: (elemento: Elemento) => `¿Quitar ${elemento.texto}?`
			})
		);
		const fila = renglon('Harina, 600 gramos');
		await fila.click();
		await page.getByRole('button', { name: 'Quitar Harina, 600 gramos' }).click();
		await expect.element(page.getByText('¿Quitar Harina, 600 gramos?')).toBeInTheDocument();
		const reproducir = vi.spyOn(sonido, 'reproducir');

		window.dispatchEvent(new CustomEvent('volveratras', { cancelable: true }));

		await expect.element(page.getByText('¿Quitar Harina, 600 gramos?')).not.toBeInTheDocument();
		await expect.element(fila).toHaveAttribute('aria-expanded', 'true');
		expect(reproducir.mock.calls.filter(([nombre]) => nombre === 'cancelar')).toHaveLength(1);

		window.dispatchEvent(new CustomEvent('volveratras', { cancelable: true }));

		await expect.element(fila).toHaveAttribute('aria-expanded', 'false');
		expect(reproducir.mock.calls.filter(([nombre]) => nombre === 'cancelar')).toHaveLength(2);
		expect(document.activeElement).toBe(fila.element());
	});
});
