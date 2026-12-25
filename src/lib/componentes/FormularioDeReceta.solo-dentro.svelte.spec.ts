import { page } from 'vitest/browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { leerTexto } from '$lib/preferencias/guardadas';
import FormularioDeReceta from './FormularioDeReceta.svelte';

function borradorDeReceta(): unknown {
	return JSON.parse(leerTexto('borradores') ?? '{}')['receta-nueva'];
}

beforeEach(() => {
	localStorage.clear();
});

describe('FormularioDeReceta con recetas que solo se usan dentro de otras', () => {
	it('muestra el interruptor después de Rinde solo cuando hay rinde escrito', async () => {
		render(FormularioDeReceta, { onGuardado: () => undefined });
		const interruptor = page.getByRole('switch', { name: 'Solo se usa dentro de otras' });
		expect(interruptor.elements()).toHaveLength(0);

		await page.getByLabelText('Rinde, opcional').fill('1200');
		await expect.element(interruptor).toBeInTheDocument();
		const rinde = document.getElementById('rinde')!;
		const piezas = document.getElementById('piezas')!;
		expect(
			Boolean(
				rinde.compareDocumentPosition(interruptor.element()) & Node.DOCUMENT_POSITION_FOLLOWING
			)
		).toBe(true);
		expect(
			Boolean(
				piezas.compareDocumentPosition(interruptor.element()) & Node.DOCUMENT_POSITION_FOLLOWING
			)
		).toBe(true);
	});

	it('al activarlo desaparece Piezas sin mover el foco y guarda una pieza', async () => {
		const guardar = vi.fn();
		render(FormularioDeReceta, { onGuardado: guardar });
		await page.getByLabelText('Nombre').fill('Betún');
		await page.getByLabelText('Rinde, opcional').fill('1200');
		const interruptor = page.getByRole('switch', { name: 'Solo se usa dentro de otras' });
		await interruptor.click();

		expect(document.getElementById('piezas')).toBeNull();
		expect(document.activeElement).toBe(interruptor.element());
		expect(document.querySelector('[role="status"], [aria-live]')?.textContent ?? '').toBe('');

		await page.getByRole('button', { name: 'Guardar receta' }).click();
		expect(guardar).toHaveBeenLastCalledWith({
			nombre: 'Betún',
			piezas: 1,
			rinde: { cantidad: 1200, unidad: 'g' },
			soloDentro: true,
			preparacion: ''
		});
	});

	it('vaciar Rinde apaga el interruptor y vuelve a pedir piezas', async () => {
		const guardar = vi.fn();
		render(FormularioDeReceta, { onGuardado: guardar });
		await page.getByLabelText('Nombre').fill('Betún');
		await page.getByLabelText('Rinde, opcional').fill('1200');
		const interruptor = page.getByRole('switch', { name: 'Solo se usa dentro de otras' });
		await interruptor.click();
		await page.getByLabelText('Rinde, opcional').fill('');

		expect(interruptor.elements()).toHaveLength(0);
		await expect.element(page.getByLabelText('Piezas por tanda')).toBeInTheDocument();
		await page.getByRole('button', { name: 'Guardar receta' }).click();
		await expect
			.element(page.getByText('Escribe cuántas piezas salen por tanda'))
			.toBeInTheDocument();
		expect(guardar).not.toHaveBeenCalled();
	});

	it('vaciar y volver a escribir Rinde conserva el interruptor activado', async () => {
		const guardar = vi.fn();
		render(FormularioDeReceta, { onGuardado: guardar });
		await page.getByLabelText('Nombre').fill('Betún');
		await page.getByLabelText('Rinde, opcional').fill('1200');
		const interruptor = page.getByRole('switch', { name: 'Solo se usa dentro de otras' });
		await interruptor.click();
		await page.getByLabelText('Rinde, opcional').fill('');
		await expect.element(page.getByLabelText('Piezas por tanda')).toBeInTheDocument();
		await page.getByLabelText('Rinde, opcional').fill('2');
		await expect.element(interruptor).toHaveAttribute('aria-checked', 'true');
		await page.getByRole('button', { name: 'Guardar receta' }).click();
		expect(guardar).toHaveBeenLastCalledWith({
			nombre: 'Betún',
			piezas: 1,
			rinde: { cantidad: 2, unidad: 'g' },
			soloDentro: true,
			preparacion: ''
		});
	});

	it('vaciar Rinde y guardar con piezas deja la receta sin la marca', async () => {
		const guardar = vi.fn();
		render(FormularioDeReceta, { onGuardado: guardar });
		await page.getByLabelText('Nombre').fill('Betún');
		await page.getByLabelText('Rinde, opcional').fill('1200');
		await page.getByRole('switch', { name: 'Solo se usa dentro de otras' }).click();
		await page.getByLabelText('Rinde, opcional').fill('');
		await page.getByLabelText('Piezas por tanda').fill('8');
		await page.getByRole('button', { name: 'Guardar receta' }).click();
		expect(guardar).toHaveBeenLastCalledWith({
			nombre: 'Betún',
			piezas: 8,
			preparacion: ''
		});
	});

	it('al desactivarlo en una receta guardada Piezas aparece vacío y es obligatorio', async () => {
		const guardar = vi.fn();
		render(FormularioDeReceta, {
			onGuardado: guardar,
			inicial: {
				nombre: 'Betún',
				piezas: 1,
				preparacion: '',
				rinde: { cantidad: 1200, unidad: 'g' },
				soloDentro: true
			}
		});
		const interruptor = page.getByRole('switch', { name: 'Solo se usa dentro de otras' });
		await expect.element(interruptor).toHaveAttribute('aria-checked', 'true');
		expect(document.getElementById('piezas')).toBeNull();

		await interruptor.click();
		await expect.element(page.getByLabelText('Piezas por tanda')).toHaveValue('');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		await expect
			.element(page.getByText('Escribe cuántas piezas salen por tanda'))
			.toBeInTheDocument();
		expect(guardar).not.toHaveBeenCalled();

		await page.getByLabelText('Piezas por tanda').fill('8');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		expect(guardar).toHaveBeenLastCalledWith({
			nombre: 'Betún',
			piezas: 8,
			rinde: { cantidad: 1200, unidad: 'g' },
			preparacion: ''
		});
	});

	it('guarda y recupera el interruptor en el borrador del alta', async () => {
		const primera = render(FormularioDeReceta, {
			borrador: 'receta-nueva',
			onGuardado: () => undefined
		});
		await page.getByLabelText('Rinde, opcional').fill('1200');
		await page.getByRole('switch', { name: 'Solo se usa dentro de otras' }).click();
		await expect
			.poll(() => (borradorDeReceta() as { campos: { soloDentro?: string } })?.campos)
			.toMatchObject({ rinde: '1200', soloDentro: 'true' });
		await primera.unmount();

		render(FormularioDeReceta, { borrador: 'receta-nueva', onGuardado: () => undefined });
		await expect
			.element(page.getByRole('switch', { name: 'Solo se usa dentro de otras' }))
			.toHaveAttribute('aria-checked', 'true');
		expect(document.getElementById('piezas')).toBeNull();
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(FormularioDeReceta, { onGuardado: () => undefined });
		await page.getByLabelText('Rinde, opcional').fill('1200');
		await page.getByRole('switch', { name: 'Solo se usa dentro de otras' }).click();
		expect((await axe.run(document.body)).violations).toEqual([]);
	});
});
