import '../../app.css';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import PrecioDestacado from './PrecioDestacado.svelte';

function comprobarBloque(bloque: HTMLElement, frase: HTMLElement) {
	const rectBloque = bloque.getBoundingClientRect();
	const rectFrase = frase.getBoundingClientRect();
	for (const propiedad of ['left', 'top', 'width', 'height'] as const) {
		expect(rectFrase[propiedad]).toBeCloseTo(rectBloque[propiedad], 1);
	}
	const margen = 6;
	const puntos: [number, number][] = [
		[rectBloque.left + rectBloque.width / 2, rectBloque.top + rectBloque.height / 2],
		[rectBloque.left + margen, rectBloque.top + margen],
		[rectBloque.right - margen, rectBloque.top + margen],
		[rectBloque.left + margen, rectBloque.bottom - margen],
		[rectBloque.right - margen, rectBloque.bottom - margen]
	];
	for (const [x, y] of puntos) {
		expect(document.elementFromPoint(x, y)).toBe(frase);
	}
}

describe('PrecioDestacado', () => {
	it('el dedo encuentra la frase en todo el bloque y su recuadro lo cubre', async () => {
		const contenedor = document.createElement('div');
		document.body.appendChild(contenedor);
		try {
			for (const ancho of [320, 400]) {
				contenedor.style.width = `${ancho}px`;
				const vista = render(
					PrecioDestacado,
					{ etiqueta: 'Precio de venta por pieza:', importe: '$23.50' },
					{ baseElement: contenedor }
				);
				const bloque = contenedor.querySelector('p.precio-destacado') as HTMLElement;
				const frase = [...bloque.querySelectorAll('span')].find(
					(span) => span.textContent === 'Precio de venta por pieza: $23.50'
				) as HTMLElement;
				comprobarBloque(bloque, frase);
				expect((await axe.run(contenedor)).violations).toEqual([]);
				await vista.unmount();
			}
		} finally {
			contenedor.remove();
		}
	});

	it('lee el precio una sola vez como frase entera', () => {
		render(PrecioDestacado, {
			etiqueta: 'Precio de venta por pieza:',
			importe: '$23.50'
		});

		const parrafo = document.querySelector('p.precio-destacado') as HTMLElement;
		expect(parrafo).toBeTruthy();
		const recorrido = document.createTreeWalker(parrafo, NodeFilter.SHOW_TEXT);
		const legibles: string[] = [];
		for (let nodo = recorrido.nextNode(); nodo; nodo = recorrido.nextNode()) {
			if (nodo.parentElement?.closest('[aria-hidden="true"]')) continue;
			if (nodo.textContent?.trim()) legibles.push(nodo.textContent.trim());
		}
		expect(legibles).toEqual(['Precio de venta por pieza: $23.50']);
		parrafo.querySelectorAll('span:not(.texto-encima)').forEach((span) => {
			expect(span.getAttribute('aria-hidden')).toBe('true');
		});
	});

	it('el importe se ve más grande que el título de la pantalla', () => {
		const titulo = document.createElement('h1');
		document.body.appendChild(titulo);
		render(PrecioDestacado, { etiqueta: 'Total:', importe: '$795.00' });

		const importe = document.querySelector('.precio-destacado .importe')!;
		const tamano = (nodo: Element) => parseFloat(getComputedStyle(nodo).fontSize);
		expect(tamano(importe)).toBeGreaterThan(tamano(titulo));
		titulo.remove();
	});

	it('no tiene violaciones de accesibilidad', async () => {
		const vista = render(PrecioDestacado, {
			etiqueta: 'Precio de venta por pieza:',
			importe: '$23.50'
		});
		const principal = document.createElement('main');
		document.body.appendChild(principal);
		principal.appendChild(vista.container);

		expect((await axe.run(principal)).violations).toEqual([]);
	});
});
