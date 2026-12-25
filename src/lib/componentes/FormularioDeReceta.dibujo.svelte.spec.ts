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

describe('Dibujo en FormularioDeReceta', () => {
	it('es el último campo, empieza en Según el nombre y ofrece los quince dibujos', async () => {
		render(FormularioDeReceta, { onGuardado: () => undefined });
		const selector = document.getElementById('dibujo') as HTMLSelectElement;
		const etiqueta = document.getElementById('dibujo-etiqueta')!;
		const preparacion = document.getElementById('preparacion')!;
		const guardar = document.querySelector('button[type="submit"]')!;

		expect(selector.tagName.toLowerCase()).toBe('select');
		expect(etiqueta.getAttribute('for')).toBe('dibujo');
		expect(etiqueta.getAttribute('aria-hidden')).toBe('true');
		expect(selector.getAttribute('aria-labelledby')).toBe('dibujo-etiqueta');
		expect([...selector.options].map((opcion) => opcion.textContent)).toEqual([
			M.dibujos.segunElNombre,
			M.dibujos.opciones.galleta,
			M.dibujos.opciones.pastel,
			M.dibujos.opciones.pan,
			M.dibujos.opciones.chile,
			M.dibujos.opciones.plato,
			M.dibujos.opciones.sopa,
			M.dibujos.opciones.hamburguesa,
			M.dibujos.opciones.pizza,
			M.dibujos.opciones.pescado,
			M.dibujos.opciones.camaron,
			M.dibujos.opciones.helado,
			M.dibujos.opciones.bebida,
			M.dibujos.opciones.zanahoria,
			M.dibujos.opciones.queso,
			M.dibujos.opciones.olla
		]);
		expect([...selector.options].map((opcion) => opcion.value)).toEqual([
			'',
			'galleta',
			'pastel',
			'pan',
			'chile',
			'plato',
			'sopa',
			'hamburguesa',
			'pizza',
			'pescado',
			'camaron',
			'helado',
			'bebida',
			'zanahoria',
			'queso',
			'olla'
		]);
		expect(selector.value).toBe('');
		expect(
			preparacion.compareDocumentPosition(selector) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(
			selector.compareDocumentPosition(guardar) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('elegir Pan lo guarda y volver a Según el nombre quita el campo', async () => {
		const guardar = vi.fn();
		render(FormularioDeReceta, { onGuardado: guardar });
		await page.getByLabelText('Nombre').fill('Panes');
		await page.getByLabelText('Piezas por tanda').fill('12');
		await page.getByRole('combobox', { name: 'Dibujo' }).selectOptions('pan');
		await page.getByRole('button', { name: 'Guardar receta' }).click();
		expect(guardar).toHaveBeenLastCalledWith({
			nombre: 'Panes',
			piezas: 12,
			preparacion: '',
			dibujo: 'pan'
		});

		await page.getByLabelText('Nombre').fill('Panes');
		await page.getByLabelText('Piezas por tanda').fill('12');
		await page.getByRole('combobox', { name: 'Dibujo' }).selectOptions('');
		await page.getByRole('button', { name: 'Guardar receta' }).click();
		expect(guardar).toHaveBeenLastCalledWith({
			nombre: 'Panes',
			piezas: 12,
			preparacion: ''
		});
	});

	it('recupera el dibujo elegido al salir sin guardar y volver a entrar', async () => {
		const primera = render(FormularioDeReceta, {
			borrador: 'receta-nueva',
			onGuardado: () => undefined
		});
		await page.getByLabelText('Nombre').fill('Galletas');
		await page.getByLabelText('Piezas por tanda').fill('36');
		await page.getByRole('combobox', { name: 'Dibujo' }).selectOptions('pan');
		await expect
			.poll(() => (borradorDeReceta() as { campos?: Record<string, string> })?.campos?.dibujo)
			.toBe('pan');
		await primera.unmount();

		const segunda = render(FormularioDeReceta, {
			borrador: 'receta-nueva',
			onGuardado: () => undefined
		});
		await expect.element(page.getByRole('combobox', { name: 'Dibujo' })).toHaveValue('pan');
		await expect
			.element(page.getByText('Se recuperó lo que quedó sin guardar.'))
			.toBeInTheDocument();

		await page.getByRole('button', { name: 'Guardar receta' }).click();
		await expect.poll(() => borradorDeReceta()).toBeUndefined();
		await expect.element(page.getByRole('combobox', { name: 'Dibujo' })).toHaveValue('');
		await segunda.unmount();
	});

	it('en edición arranca con el dibujo guardado y lo conserva al editar otra cosa', async () => {
		const guardar = vi.fn();
		render(FormularioDeReceta, {
			onGuardado: guardar,
			inicial: { nombre: 'Galletas', piezas: 36, preparacion: '', dibujo: 'pastel' }
		});
		await expect.element(page.getByRole('combobox', { name: 'Dibujo' })).toHaveValue('pastel');
		await page.getByLabelText('Piezas por tanda').fill('24');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		expect(guardar).toHaveBeenLastCalledWith({
			nombre: 'Galletas',
			piezas: 24,
			preparacion: '',
			dibujo: 'pastel'
		});
	});
});
