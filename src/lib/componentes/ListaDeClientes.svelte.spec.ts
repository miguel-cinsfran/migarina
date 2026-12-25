import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import type { Cliente } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import ListaDeClientes from './ListaDeClientes.svelte';

const clientes: Cliente[] = [
	{ id: 'maria', nombre: 'María', telefono: '0981 123 456', creadoEn: 1 },
	{ id: 'juan', nombre: 'Juan', telefono: '', creadoEn: 2 }
];

describe('ListaDeClientes', () => {
	it('muestra un elemento por cliente', async () => {
		render(ListaDeClientes, { clientes });

		expect(document.querySelectorAll('li')).toHaveLength(2);
		await expect.element(page.getByText('María', { exact: true })).toBeInTheDocument();
		await expect.element(page.getByText('Teléfono: 0981 123 456')).toBeInTheDocument();
	});

	it('muestra solo el nombre cuando no hay telefono', async () => {
		render(ListaDeClientes, { clientes });

		await expect.element(page.getByText('Juan', { exact: true })).toBeInTheDocument();
		expect(document.body.textContent).not.toContain('Juan,');
	});

	it('cada fila es un botón con la ficha como nombre', async () => {
		render(ListaDeClientes, { clientes });

		await expect
			.element(page.getByRole('button', { name: 'María, 0981 123 456' }))
			.toBeInTheDocument();
		await expect.element(page.getByRole('button', { name: 'Juan' })).toBeInTheDocument();
	});

	it('explica cómo agregar el primero cuando está vacía', async () => {
		render(ListaDeClientes, { clientes: [] });

		await expect.element(page.getByText(M.clientes.listaVacia)).toBeInTheDocument();
		await expect
			.element(page.getByRole('region', { name: 'Clientes guardados' }))
			.toBeInTheDocument();
		const dibujo = document.querySelector('svg.gata');
		expect(dibujo?.getAttribute('aria-hidden')).toBe('true');
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(ListaDeClientes, { clientes });

		const resultado = await axe.run(document.body);
		expect(resultado.violations).toEqual([]);
	});
});
