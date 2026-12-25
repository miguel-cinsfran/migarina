import { page } from 'vitest/browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { M } from '$lib/mensajes/ui';
import { leerTexto } from '$lib/preferencias/guardadas';
import FormularioDeReceta from './FormularioDeReceta.svelte';

function borradorDeReceta(): unknown {
	return JSON.parse(leerTexto('borradores') ?? '{}')['receta-nueva'];
}

beforeEach(() => {
	localStorage.clear();
});

describe('FormularioDeReceta con rinde', () => {
	it('pide rinde decimal y su unidad con etiquetas separadas y ayuda', () => {
		render(FormularioDeReceta, { onGuardado: () => undefined });
		const rinde = document.getElementById('rinde')!;
		expect(rinde).toHaveAttribute('type', 'text');
		expect(rinde).toHaveAttribute('inputmode', 'decimal');
		expect(rinde).not.toHaveAttribute('pattern');
		expect(page.getByLabelText('Rinde, opcional').elements()).toHaveLength(1);
		expect(page.getByLabelText('Unidad de lo que rinde').elements()).toHaveLength(1);
		expect(
			[...document.querySelector('#unidad-de-rinde')!.querySelectorAll('option')].map(
				(opcion) => opcion.textContent
			)
		).toEqual(['gramos', 'kilos', 'mililitros', 'litros', 'unidades']);
		expect(
			page
				.getByText(
					'Para usarla dentro de otra receta. Pesa, mide o cuenta lo que sale de una tanda.'
				)
				.elements()
		).toHaveLength(1);
	});

	it('guarda un rinde en unidades enteras y rechaza un rinde decimal', async () => {
		const guardar = vi.fn();
		render(FormularioDeReceta, { onGuardado: guardar });
		await page.getByLabelText('Nombre').fill('Tortillas');
		await page.getByLabelText('Piezas por tanda').fill('12');
		await page.getByLabelText('Rinde, opcional').fill('2,5');
		await page.getByLabelText('Unidad de lo que rinde').selectOptions('u');
		await page.getByRole('button', { name: 'Guardar receta' }).click();
		await expect
			.element(page.getByText('Escribe un número entero mayor que cero'))
			.toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('rinde'));
		expect(document.getElementById('rinde')).toHaveAttribute('aria-invalid', 'true');
		expect(document.getElementById('rinde')?.getAttribute('aria-describedby')).toContain(
			'rinde-error'
		);
		expect(guardar).not.toHaveBeenCalled();

		await page.getByLabelText('Rinde, opcional').fill('20');
		await page.getByRole('button', { name: 'Guardar receta' }).click();
		expect(guardar).toHaveBeenLastCalledWith({
			nombre: 'Tortillas',
			piezas: 12,
			rinde: { cantidad: 20, unidad: 'u' },
			preparacion: ''
		});
	});

	it('guarda el rinde con la unidad elegida y rechaza un rinde de cero', async () => {
		const guardar = vi.fn();
		render(FormularioDeReceta, { onGuardado: guardar });
		await page.getByLabelText('Nombre').fill('Betún');
		await page.getByLabelText('Piezas por tanda').fill('1');
		await page.getByLabelText('Rinde, opcional').fill('0');
		await page.getByRole('button', { name: 'Guardar receta' }).click();
		await expect.element(page.getByText('Escribe una cantidad mayor que cero')).toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('rinde'));
		expect(guardar).not.toHaveBeenCalled();

		await page.getByLabelText('Rinde, opcional').fill('1,2');
		await page.getByLabelText('Unidad de lo que rinde').selectOptions('kg');
		await page.getByRole('button', { name: 'Guardar receta' }).click();
		expect(guardar).toHaveBeenLastCalledWith({
			nombre: 'Betún',
			piezas: 1,
			rinde: { cantidad: 1.2, unidad: 'kg' },
			preparacion: ''
		});
	});

	it('guarda rinde y unidad en el borrador del alta y los recupera', async () => {
		const primera = render(FormularioDeReceta, {
			borrador: 'receta-nueva',
			onGuardado: () => undefined
		});
		await page.getByLabelText('Rinde, opcional').fill('1200');
		await page.getByLabelText('Unidad de lo que rinde').selectOptions('ml');
		await expect
			.poll(
				() => (borradorDeReceta() as { campos: { rinde?: string; unidadDeRinde?: string } })?.campos
			)
			.toMatchObject({ rinde: '1200', unidadDeRinde: 'ml' });
		await primera.unmount();

		render(FormularioDeReceta, { borrador: 'receta-nueva', onGuardado: () => undefined });
		await expect.element(page.getByLabelText('Rinde, opcional')).toHaveValue('1200');
		await expect.element(page.getByLabelText('Unidad de lo que rinde')).toHaveValue('ml');
	});

	it('impide vaciar el rinde o pasar de peso a volumen cuando otras recetas la usan', async () => {
		const guardar = vi.fn();
		const inicial = {
			nombre: 'Betún',
			piezas: 1,
			preparacion: '',
			rinde: { cantidad: 1200, unidad: 'g' as const }
		};
		render(FormularioDeReceta, {
			onGuardado: guardar,
			inicial,
			usadaPor: ['Pastel', 'Cupcakes']
		});
		await expect.element(page.getByLabelText('Rinde, opcional')).toHaveValue('1200');

		await page.getByLabelText('Rinde, opcional').fill('');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		await expect
			.element(page.getByText('La usan Pastel y Cupcakes. Quítala de ahí primero.'))
			.toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('rinde'));
		expect(guardar).not.toHaveBeenCalled();

		await page.getByLabelText('Rinde, opcional').fill('1200');
		await page.getByLabelText('Unidad de lo que rinde').selectOptions('ml');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		await expect
			.element(page.getByText('La usan Pastel y Cupcakes. Quítala de ahí primero.'))
			.toBeInTheDocument();
		expect(guardar).not.toHaveBeenCalled();

		await page.getByLabelText('Unidad de lo que rinde').selectOptions('g');
		await page.getByLabelText('Rinde, opcional').fill('1500');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		expect(guardar).toHaveBeenLastCalledWith({
			nombre: 'Betún',
			piezas: 1,
			rinde: { cantidad: 1500, unidad: 'g' },
			preparacion: ''
		});
	});

	it('junta los nombres con Intl.ListFormat sin aceptar valores que no son listas', () => {
		const lista = new Intl.ListFormat('es', { style: 'long', type: 'conjunction' });
		const nombres = ['Pastel', 'Cupcakes', 'Tarta'];
		expect(M.recetasDentro.errorBorrarReceta(nombres)).toBe(
			`No se puede borrar: la usan ${lista.format(nombres)}.`
		);
		expect(() => M.recetasDentro.errorBorrarReceta(1 as unknown as string[])).toThrow(TypeError);
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(FormularioDeReceta, { onGuardado: () => undefined });
		expect((await axe.run(document.body)).violations).toEqual([]);
	});
});
