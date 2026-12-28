import '../../app.css';
import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import type { MercanciaConCosto } from '$lib/datos/consultas';
import type { Moneda } from '$lib/dominio/tipos';
import { M } from '$lib/mensajes/ui';
import ListaDeMercancias from './ListaDeMercancias.svelte';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };
const sinCompra: MercanciaConCosto = {
	id: 'plato',
	nombre: 'Plato',
	recargoPorciento: null,
	cantidad: null,
	precioUnitarioCentavos: null,
	gastosCentavos: 0,
	costoUnitarioCc: null,
	precioVentaCentavos: null,
	gananciaCc: null
};
const conCompra: MercanciaConCosto = {
	id: 'taza',
	nombre: 'Taza',
	recargoPorciento: null,
	cantidad: 10,
	precioUnitarioCentavos: 500,
	gastosCentavos: 200,
	costoUnitarioCc: 52000,
	precioVentaCentavos: 700,
	gananciaCc: 18000
};

describe('ListaDeMercancias', () => {
	it('avisa cuando una mercancía aún no tiene compras', async () => {
		render(ListaDeMercancias, { mercancias: [sinCompra], moneda });
		await expect.element(page.getByText('Plato', { exact: true })).toBeInTheDocument();
		await expect.element(page.getByText('Sin compras.')).toBeInTheDocument();
		await expect.element(page.getByText('$0.00')).not.toBeInTheDocument();
	});

	it('explica cómo agregar la primera cuando está vacía', async () => {
		render(ListaDeMercancias, { mercancias: [], moneda });

		await expect.element(page.getByText(M.mercancias.listaVacia)).toBeInTheDocument();
		await expect
			.element(page.getByRole('region', { name: 'Mercancías guardadas' }))
			.toBeInTheDocument();
		expect(document.querySelector('svg.gata')).toBeNull();
	});

	it('cada fila es un botón con la ficha como nombre', async () => {
		render(ListaDeMercancias, { mercancias: [sinCompra], moneda });
		await expect
			.element(page.getByRole('button', { name: 'Plato, sin compras.' }))
			.toBeInTheDocument();
	});

	it('la fila con compras junta la ficha, la venta y la ganancia', async () => {
		render(ListaDeMercancias, { mercancias: [conCompra], moneda });
		const fila = page.getByRole('button', {
			name:
				'Taza, 10 unidades a $5.00, gastos $2.00. Cada uno cuesta $5.20 ' +
				'y se vende a $7.00. Ganas $1.80, el 26 por ciento del precio.'
		});
		await expect.element(fila).toBeInTheDocument();
		await expect.element(fila).toHaveTextContent('Taza');
		await expect.element(page.getByText('$7.00', { exact: true })).toBeInTheDocument();
		await expect.element(page.getByText('Ganas $1.80.', { exact: true })).toBeInTheDocument();
		expect(document.body.textContent).not.toContain('por ciento');
	});

	it('muestra el precio fijo de una mercancía sin compras sin ganancia', async () => {
		render(ListaDeMercancias, {
			mercancias: [{ ...sinCompra, precioVentaCentavos: 3500 }],
			moneda
		});
		const fila = page.getByRole('button', { name: 'Plato $35.00. Sin compras.' });
		await expect.element(fila).toBeInTheDocument();
		await expect.element(page.getByText('Sin compras.')).toBeInTheDocument();
		expect(document.body.textContent).not.toContain('Ganas');
	});

	it('dice que no deja ganancia cuando la ganancia o la pérdida redondean a cero centavos', async () => {
		for (const gananciaCc of [40, -40]) {
			const vista = render(ListaDeMercancias, {
				mercancias: [{ ...conCompra, gananciaCc }],
				moneda
			});
			await expect.element(page.getByText('No deja ganancia.')).toBeInTheDocument();
			expect(document.body.textContent).not.toContain('Ganas');
			expect(document.body.textContent).not.toContain('Pierdes');
			await vista.unmount();
		}
	});

	it('la lista ya no ofrece Anotar compra en la fila', async () => {
		render(ListaDeMercancias, { mercancias: [sinCompra, conCompra], moneda });
		expect(page.getByRole('button', { name: /Anotar compra/ }).elements()).toHaveLength(0);
		expect(page.getByRole('link').elements()).toHaveLength(0);
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(ListaDeMercancias, { mercancias: [sinCompra], moneda });
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('con la letra al 200 % no se sale de un contenedor de 400 px', async () => {
		const raiz = document.documentElement;
		const letraAnterior = raiz.style.fontSize;
		try {
			raiz.style.fontSize = '200%';
			const { container } = render(ListaDeMercancias, {
				mercancias: [
					{
						...conCompra,
						nombre: 'Moldes de silicona para cupcakes en forma de corazón',
						precioVentaCentavos: 7200,
						gananciaCc: 270000
					}
				],
				moneda
			});
			container.style.width = '400px';
			container.style.boxSizing = 'border-box';
			container.style.padding = '0 1rem';
			await expect
				.element(page.getByText('Moldes de silicona para cupcakes en forma de corazón'))
				.toBeInTheDocument();
			const lista = container.querySelector('ul') as HTMLElement;
			const relleno = parseFloat(getComputedStyle(container).paddingLeft) * 2;
			expect(lista.getBoundingClientRect().width).toBeLessThanOrEqual(
				container.clientWidth - relleno
			);
			expect(container.scrollWidth).toBeLessThanOrEqual(container.clientWidth);
		} finally {
			raiz.style.fontSize = letraAnterior;
		}
	});
});
