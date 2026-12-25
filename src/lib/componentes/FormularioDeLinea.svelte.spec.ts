import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import type { Ingrediente } from '$lib/dominio/tipos';
import FormularioDeLinea from './FormularioDeLinea.svelte';

const ingredientes: Ingrediente[] = [
	{ id: 'harina', nombre: 'Harina', familia: 'peso', cantidadBase: 1000, precioCentavos: 50000 },
	{ id: 'huevos', nombre: 'Huevos', familia: 'conteo', cantidadBase: 12, precioCentavos: 60000 }
];

describe('FormularioDeLinea', () => {
	it('ofrece solo las unidades de la familia elegida', async () => {
		render(FormularioDeLinea, { ingredientes, onAgregado: vi.fn() });
		await page.getByRole('combobox', { name: 'Ingrediente' }).selectOptions('harina');
		expect(
			[...document.querySelector('#unidad-de-linea')!.querySelectorAll('option')].map(
				(opcion) => opcion.textContent
			)
		).toEqual(['gramos', 'kilos', 'tazas', 'cucharadas', 'cucharaditas']);
		await page.getByRole('combobox', { name: 'Ingrediente' }).selectOptions('huevos');
		expect(
			[...document.querySelector('#unidad-de-linea')!.querySelectorAll('option')].map(
				(opcion) => opcion.textContent
			)
		).toEqual(['unidades', 'docenas']);
	});

	it('usa un campo de texto y no deshabilita agregar', async () => {
		render(FormularioDeLinea, { ingredientes, onAgregado: vi.fn() });
		await expect.element(page.getByLabelText('Cantidad')).toHaveAttribute('type', 'text');
		await expect
			.element(page.getByRole('button', { name: 'Agregar ingrediente' }))
			.not.toBeDisabled();
	});

	it('después de agregar deja todo vacío y enfoca el campo del ingrediente', async () => {
		const onAgregado = vi.fn();
		render(FormularioDeLinea, { ingredientes, onAgregado });

		await page.getByRole('combobox', { name: 'Ingrediente' }).selectOptions('harina');
		await page.getByLabelText('Cantidad').fill('1,500');
		await page.getByRole('button', { name: 'Agregar ingrediente' }).click();
		await expect.poll(() => onAgregado.mock.calls.length).toBe(1);
		expect(onAgregado).toHaveBeenCalledWith('harina', 1500, 'g');
		await expect.element(page.getByRole('combobox', { name: 'Ingrediente' })).toHaveValue('');
		await expect.element(page.getByLabelText('Cantidad')).toHaveValue('');
		await expect
			.poll(() => document.activeElement)
			.toBe(document.getElementById('ingrediente-de-linea'));
	});

	it('nombra las opciones que son recetas, usa sus unidades y avisa en el alta', async () => {
		const onAgregado = vi.fn();
		render(FormularioDeLinea, {
			ingredientes: [
				...ingredientes,
				{
					id: 'betun',
					nombre: 'Betún, receta',
					familia: 'peso',
					cantidadBase: 1200,
					precioCentavos: 0,
					esReceta: true,
					unidades: ['g', 'kg']
				}
			],
			onAgregado
		});
		const opciones = [
			...document.querySelector('#ingrediente-de-linea')!.querySelectorAll('option')
		].map((opcion) => opcion.textContent);
		expect(opciones).toEqual(['Elige un ingrediente', 'Harina', 'Huevos', 'Betún, receta']);
		await page.getByRole('combobox', { name: 'Ingrediente' }).selectOptions('betun');
		expect(
			[...document.querySelector('#unidad-de-linea')!.querySelectorAll('option')].map(
				(opcion) => opcion.textContent
			)
		).toEqual(['gramos', 'kilos']);
		await page.getByLabelText('Cantidad').fill('300');
		await page.getByRole('button', { name: 'Agregar ingrediente' }).click();
		await expect.poll(() => onAgregado.mock.calls.length).toBe(1);
		expect(onAgregado).toHaveBeenCalledWith('betun', 300, 'g', undefined, true);
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(FormularioDeLinea, { ingredientes, onAgregado: vi.fn() });
		expect((await axe.run(document.body)).violations).toEqual([]);
	});
});
