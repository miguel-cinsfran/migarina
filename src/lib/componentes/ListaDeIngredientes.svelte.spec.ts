import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import type { Ingrediente, Moneda } from '$lib/dominio/tipos';
import { M } from '$lib/mensajes/ui';
import ListaDeIngredientes from './ListaDeIngredientes.svelte';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };
const ingredientes: Ingrediente[] = [
	{ id: 'harina', nombre: 'Harina', familia: 'peso', cantidadBase: 1000, precioCentavos: 3200 },
	{ id: 'leche', nombre: 'Leche', familia: 'volumen', cantidadBase: 1.5, precioCentavos: 3200 }
];

const propiedades = { ingredientes, moneda };

describe('ListaDeIngredientes', () => {
	it('muestra un elemento por ingrediente', async () => {
		render(ListaDeIngredientes, propiedades);

		expect(document.querySelectorAll('li')).toHaveLength(2);
		await expect.element(page.getByText(/Harina/)).toBeInTheDocument();
		await expect.element(page.getByText('Harina', { exact: true })).toBeInTheDocument();
		await expect
			.element(
				page.getByRole('button', { name: M.ingredientes.ficha('Harina', '$32.00', '1 kilo') })
			)
			.toBeInTheDocument();
		const importes = [...document.querySelectorAll('.importe')].map((nodo) => nodo.textContent);
		expect(importes).toEqual(['$32.00', '$32.00']);
		const notas = [...document.querySelectorAll('.nota')].map((nodo) => nodo.textContent);
		expect(notas).toEqual(['por 1 kilo', 'por 1.5 mililitros']);
		expect(page.getByText(M.ingredientes.fichaDetalle('$32.00', '1 kilo')).elements()).toEqual([]);
	});

	it('cada fila es un botón con la ficha como nombre', async () => {
		render(ListaDeIngredientes, propiedades);

		await expect
			.element(
				page.getByRole('button', { name: M.ingredientes.ficha('Harina', '$32.00', '1 kilo') })
			)
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: 'Leche, $32.00 por 1.5 mililitros' }))
			.toBeInTheDocument();
	});

	it('la lista ya no ofrece Anotar precio en la fila', async () => {
		render(ListaDeIngredientes, propiedades);

		await expect
			.element(
				page.getByRole('button', { name: M.ingredientes.ficha('Harina', '$32.00', '1 kilo') })
			)
			.toBeInTheDocument();
		expect(page.getByRole('button', { name: /Anotar precio/ }).elements()).toHaveLength(0);
		expect(page.getByRole('link').elements()).toHaveLength(0);
	});

	it('explica cómo agregar el primero cuando está vacía', async () => {
		render(ListaDeIngredientes, { ...propiedades, ingredientes: [] });

		await expect.element(page.getByText(M.ingredientes.listaVacia)).toBeInTheDocument();
		await expect
			.element(page.getByRole('region', { name: 'Ingredientes guardados' }))
			.toBeInTheDocument();
		expect(document.querySelector('svg.gata')).toBeNull();
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(ListaDeIngredientes, propiedades);

		const resultado = await axe.run(document.body);
		expect(resultado.violations).toEqual([]);
	});
});
