import '../../app.css';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import RenglonDeImporte from './RenglonDeImporte.svelte';

function legible(elemento: Element): string[] {
	const recorrido = document.createTreeWalker(elemento, NodeFilter.SHOW_TEXT);
	const nodos: string[] = [];
	for (let nodo = recorrido.nextNode(); nodo; nodo = recorrido.nextNode()) {
		if (nodo.parentElement?.closest('[aria-hidden="true"]')) continue;
		if (nodo.textContent?.trim()) nodos.push(nodo.textContent.trim());
	}
	return nodos;
}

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

describe('RenglonDeImporte', () => {
	it('el dedo encuentra la frase en todo el bloque y su recuadro lo cubre', async () => {
		const contenedor = document.createElement('div');
		document.body.appendChild(contenedor);
		try {
			for (const ancho of [320, 400]) {
				contenedor.style.width = `${ancho}px`;
				const vista = render(
					RenglonDeImporte,
					{ etiqueta: 'Trabajo y gastos fijos de toda la tanda:', importe: '₲ 12.345.678' },
					{ baseElement: contenedor }
				);
				const bloque = contenedor.querySelector('p') as HTMLElement;
				const frase = [...bloque.querySelectorAll('span')].find(
					(span) => span.textContent === 'Trabajo y gastos fijos de toda la tanda: ₲ 12.345.678'
				) as HTMLElement;
				comprobarBloque(bloque, frase);
				expect((await axe.run(contenedor)).violations).toEqual([]);
				await vista.unmount();
			}
		} finally {
			contenedor.remove();
		}
	});

	it('lee la etiqueta y el importe una sola vez, con texto propio cuando lo recibe', () => {
		const vista = render(RenglonDeImporte, {
			etiqueta: 'Costo de la tanda:',
			importe: '$850.00'
		});
		const parrafo = vista.container.querySelector('p') as HTMLElement;
		expect(legible(parrafo)).toEqual(['Costo de la tanda: $850.00']);
		const visual = parrafo.querySelector('[aria-hidden="true"]') as HTMLElement;
		expect(visual).toBeTruthy();
		expect(visual.querySelector('.cifra')?.textContent).toBe('$850.00');
		expect(visual.querySelector('.etiqueta')?.textContent).toBe('Costo de la tanda:');
		vista.unmount();

		const conTexto = render(RenglonDeImporte, {
			etiqueta: 'Vendido',
			importe: '$1,310.00',
			texto: 'Vendido: $1,310.00.'
		});
		expect(legible(conTexto.container.querySelector('p')!)).toEqual(['Vendido: $1,310.00.']);
		conTexto.unmount();
	});

	it('alinea el importe a la derecha y lo baja de renglón si no entran', () => {
		const contenedor = document.createElement('div');
		contenedor.style.width = '320px';
		document.body.appendChild(contenedor);
		try {
			render(
				RenglonDeImporte,
				{
					etiqueta: 'Trabajo y gastos fijos de toda la tanda:',
					importe: '₲ 12.345.678',
					destacado: true
				},
				{ baseElement: contenedor }
			);
			const parrafo = contenedor.querySelector('p') as HTMLElement;
			const etiqueta = parrafo.querySelector('.etiqueta') as HTMLElement;
			const cifra = parrafo.querySelector('.cifra') as HTMLElement;
			expect(parrafo.getBoundingClientRect().right).toBeLessThanOrEqual(320);
			expect(cifra.getBoundingClientRect().right).toBeLessThanOrEqual(320);
			expect(cifra.getBoundingClientRect().right).toBeCloseTo(
				parrafo.getBoundingClientRect().right,
				1
			);
			expect(etiqueta.getBoundingClientRect().right).toBeLessThanOrEqual(320);
			expect(cifra.getBoundingClientRect().top).toBeGreaterThanOrEqual(
				etiqueta.getBoundingClientRect().bottom
			);
			expect(getComputedStyle(cifra).textAlign).toBe('right');
		} finally {
			contenedor.remove();
		}
	});

	it('destaca el importe a 1.35rem con peso 700 y la etiqueta en 600', () => {
		const vista = render(RenglonDeImporte, {
			etiqueta: 'Ganancia',
			importe: '$475.00',
			destacado: true
		});
		const cifra = vista.container.querySelector('.cifra') as HTMLElement;
		const etiqueta = vista.container.querySelector('.etiqueta') as HTMLElement;
		expect(getComputedStyle(cifra).fontSize).toBe(
			`${1.35 * parseFloat(getComputedStyle(document.documentElement).fontSize)}px`
		);
		expect(getComputedStyle(cifra).fontWeight).toBe('700');
		expect(getComputedStyle(etiqueta).fontWeight).toBe('600');
		const sonda = document.createElement('span');
		sonda.style.color = 'var(--color-accent-warm)';
		document.body.appendChild(sonda);
		expect(getComputedStyle(cifra).color).toBe(getComputedStyle(sonda).color);
		sonda.remove();
		vista.unmount();
	});

	it('con tono neutro destaca igual pero en el color del texto', () => {
		const vista = render(RenglonDeImporte, {
			etiqueta: 'Costo de la tanda:',
			importe: '$560.10',
			destacado: true,
			tono: 'neutro'
		});
		const cifra = vista.container.querySelector('.cifra') as HTMLElement;
		expect(getComputedStyle(cifra).fontWeight).toBe('700');
		expect(getComputedStyle(cifra).color).toBe(getComputedStyle(document.body).color);
		vista.unmount();
	});

	it('no tiene violaciones de accesibilidad', async () => {
		const vista = render(RenglonDeImporte, {
			etiqueta: 'Costo por pieza:',
			importe: '$23.61',
			destacado: true
		});
		const principal = document.createElement('main');
		document.body.appendChild(principal);
		principal.appendChild(vista.container);
		expect((await axe.run(principal)).violations).toEqual([]);
		principal.remove();
	});
});
