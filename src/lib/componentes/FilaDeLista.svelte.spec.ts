import '../../app.css';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { goto } from '$app/navigation';
import FilaDeLista from './FilaDeLista.svelte';

vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

afterEach(() => {
	vi.clearAllMocks();
});

describe('FilaDeLista', () => {
	it('es un botón con el texto como nombre', async () => {
		render(FilaDeLista, {
			texto: 'María, 0981 123 456',
			destino: '/clientes/maria'
		});
		await expect
			.element(page.getByRole('button', { name: 'María, 0981 123 456' }))
			.toBeInTheDocument();
	});

	it('junta el detalle con espacio para que el lector no lo pegue', async () => {
		render(FilaDeLista, {
			texto: 'Plato, 10 unidades a $5.00.',
			detalle: 'Ganancia por cada uno: $1.80.',
			destino: '/mercancias/plato'
		});
		await expect
			.element(
				page.getByRole('button', {
					name: 'Plato, 10 unidades a $5.00. Ganancia por cada uno: $1.80.'
				})
			)
			.toBeInTheDocument();
	});

	it('suma el precio con su punto entre el texto y el detalle', async () => {
		render(FilaDeLista, {
			texto: 'Plato, 10 unidades a $5.00 y se vende a',
			precio: '$7.00',
			detalle: 'Ganancia por cada uno: $1.80.',
			destino: '/mercancias/plato'
		});
		await expect
			.element(
				page.getByRole('button', {
					name: 'Plato, 10 unidades a $5.00 y se vende a $7.00. Ganancia por cada uno: $1.80.'
				})
			)
			.toBeInTheDocument();
	});

	it('separa el precio del texto a la vista sin quitar el punto del nombre', async () => {
		render(FilaDeLista, {
			texto: 'Recipientes de plástico',
			precio: '$35.50',
			destino: '/mercancias/recipientes'
		});
		expect(document.querySelector('.principal')?.textContent).toBe(
			'Recipientes de plástico $35.50'
		);
		await expect
			.element(page.getByRole('button', { name: 'Recipientes de plástico $35.50.' }))
			.toBeInTheDocument();
	});

	it('usa la etiqueta como nombre y deja el texto, el precio y el detalle a la vista', async () => {
		render(FilaDeLista, {
			texto: 'Taza',
			precio: '$7.00',
			detalle: 'Ganancia por cada uno: $1.80.',
			etiqueta:
				'Taza, 10 unidades a $5.00, gastos $2.00. Cada uno cuesta $5.20 ' +
				'y se vende a $7.00. Ganancia por cada uno: $1.80.',
			destino: '/mercancias/taza'
		});
		const fila = page.getByRole('button', {
			name:
				'Taza, 10 unidades a $5.00, gastos $2.00. Cada uno cuesta $5.20 ' +
				'y se vende a $7.00. Ganancia por cada uno: $1.80.'
		});
		await expect.element(fila).toBeInTheDocument();
		await expect.element(fila).toHaveTextContent('Taza');
		await expect.element(page.getByText('$7.00', { exact: true })).toBeInTheDocument();
		await expect.element(page.getByText('Ganancia por cada uno: $1.80.')).toBeInTheDocument();
	});

	it('dibuja la marca al final del nombre sin meterla en el nombre accesible', async () => {
		render(FilaDeLista, {
			texto: 'María',
			detalle: 'Atrasado, era el 27 de septiembre.',
			etiqueta: 'María. Atrasado, era el 27 de septiembre.',
			marca: { texto: 'Atrasado', tono: 'error' },
			destino: '/pedidos/atrasado'
		});

		const fila = page.getByRole('button', {
			name: 'María. Atrasado, era el 27 de septiembre.'
		});
		await expect.element(fila).toBeInTheDocument();
		const marca = document.querySelector('.marca') as HTMLElement;
		expect(marca.textContent).toBe('Atrasado');
		const estilo = getComputedStyle(marca);
		expect(estilo.fontSize).toBe('14px');
		expect(estilo.fontWeight).toBe('700');
		expect(estilo.borderTopWidth).toBe('1px');
		expect(estilo.borderRadius).toBe('6px');
		expect(estilo.backgroundColor).toBe('rgba(0, 0, 0, 0)');
		expect(estilo.color).toBe('rgb(163, 42, 31)');
		expect(estilo.borderTopColor).toBe('rgb(163, 42, 31)');
	});

	it('baja la marca al renglón siguiente cuando no entra junto al nombre', () => {
		const vista = render(FilaDeLista, {
			texto: 'María de la Rosa del Mercado del Barrio de San Miguel',
			marca: { texto: 'Atrasado', tono: 'error' },
			destino: '/pedidos/atrasado'
		});
		vista.container.style.width = '220px';

		const principal = document.querySelector('.principal') as HTMLElement;
		const marca = document.querySelector('.marca') as HTMLElement;
		const rango = document.createRange();
		rango.setStart(principal.firstChild!, 0);
		rango.setEnd(principal.firstChild!, 12);
		const primeraLinea = rango.getClientRects()[0];
		expect(marca.getBoundingClientRect().top).toBeGreaterThanOrEqual(primeraLinea.bottom - 1);
	});

	it('muestra el dibujo a la izquierda sin meterlo en el nombre accesible', async () => {
		render(FilaDeLista, {
			texto: 'Galletas de chocolate',
			dibujo: 'galleta',
			destino: '/recetas/galletas'
		});

		const fila = page.getByRole('button', { name: 'Galletas de chocolate' }).element();
		const svg = fila.querySelector('svg[data-gesto="galleta"]') as SVGElement;
		const textos = fila.querySelector('.textos')!;
		const estilo = getComputedStyle(svg);

		expect(svg.getAttribute('aria-hidden')).toBe('true');
		expect(svg.getAttribute('width')).toBe('1.75em');
		expect(svg.getAttribute('height')).toBe('1.75em');
		expect(estilo.color).toBe('rgb(47, 93, 124)');
		expect(estilo.backgroundColor).toBe('rgba(0, 0, 0, 0)');
		expect(estilo.borderRadius).toBe('0px');
		expect(estilo.flexShrink).toBe('0');
		expect(fila.hasAttribute('data-con-icono')).toBe(true);
		expect(svg.compareDocumentPosition(textos) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('al tocarla navega al destino', async () => {
		render(FilaDeLista, {
			texto: 'María, 0981 123 456',
			destino: '/clientes/maria'
		});
		await page.getByRole('button', { name: 'María, 0981 123 456' }).click();
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/clientes/maria');
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(FilaDeLista, {
			texto: 'Plato, 10 unidades a $5.00 y se vende a',
			precio: '$7.00',
			detalle: 'Ganancia por cada uno: $1.80.',
			destino: '/mercancias/plato'
		});
		expect((await axe.run(document.body)).violations).toEqual([]);
	});
});
