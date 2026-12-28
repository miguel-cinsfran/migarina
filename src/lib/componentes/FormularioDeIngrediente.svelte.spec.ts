import { page } from 'vitest/browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { NombreRepetido } from '$lib/datos/consultas/comun';
import type { Moneda } from '$lib/dominio/tipos';
import { leerTexto } from '$lib/preferencias/guardadas';
import FormularioDeIngrediente from './FormularioDeIngrediente.svelte';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };

function borradorDeIngrediente(): unknown {
	return JSON.parse(leerTexto('borradores') ?? '{}')['ingrediente-nuevo'];
}

beforeEach(() => {
	localStorage.clear();
});

describe('FormularioDeIngrediente', () => {
	it('la etiqueta de la cantidad sigue la unidad de compra', async () => {
		render(FormularioDeIngrediente, { moneda, onGuardado: () => undefined });

		await expect
			.element(page.getByRole('textbox', { name: 'Cantidad comprada, en gramos', exact: true }))
			.toBeInTheDocument();

		await page.getByRole('combobox', { name: 'Unidad de compra' }).selectOptions('volumen');

		await expect
			.element(page.getByRole('textbox', { name: 'Cantidad comprada, en mililitros', exact: true }))
			.toBeInTheDocument();
	});

	it('no deshabilita guardar si faltan datos', async () => {
		render(FormularioDeIngrediente, { moneda, onGuardado: () => undefined });

		await expect
			.element(page.getByRole('button', { name: 'Guardar ingrediente' }))
			.not.toBeDisabled();
	});

	it('el botón de guardar no lleva ícono', () => {
		render(FormularioDeIngrediente, { moneda, onGuardado: () => undefined });

		expect(
			page.getByRole('button', { name: 'Guardar ingrediente' }).element().querySelector('svg')
		).toBeNull();
	});

	it('pide el teclado con coma para el precio y la cantidad', async () => {
		render(FormularioDeIngrediente, { moneda, onGuardado: () => undefined });

		await expect
			.element(page.getByLabelText('Precio pagado'))
			.toHaveAttribute('inputmode', 'decimal');
		await expect
			.element(page.getByLabelText('Cantidad comprada'))
			.toHaveAttribute('inputmode', 'decimal');
	});

	it('muestra el error del nombre y enfoca ese campo', async () => {
		render(FormularioDeIngrediente, { moneda, onGuardado: () => undefined });

		await page.getByRole('button', { name: 'Guardar ingrediente' }).click();
		await expect.element(page.getByText('Escribe el nombre del ingrediente')).toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('nombre'));
	});

	it('avisa una vez al fallar y no avisa al guardar', async () => {
		const alFallar = vi.fn();
		const guardar = vi.fn();
		render(FormularioDeIngrediente, { moneda, onGuardado: guardar, alFallar });
		await page.getByRole('button', { name: 'Guardar ingrediente' }).click();
		expect(alFallar).toHaveBeenCalledTimes(1);

		await page.getByLabelText('Nombre').fill('Harina');
		await page.getByLabelText('Cantidad comprada').fill('1000');
		await page.getByLabelText('Precio pagado').fill('500');
		await page.getByRole('button', { name: 'Guardar ingrediente' }).click();
		expect(alFallar).toHaveBeenCalledTimes(1);
	});

	it('guarda precio con coma y cantidad con decimales', async () => {
		const guardar = vi.fn();
		render(FormularioDeIngrediente, { moneda, onGuardado: guardar });

		await page.getByLabelText('Nombre').fill('Harina');
		await page.getByLabelText('Cantidad comprada').fill('1,5');
		await page.getByLabelText('Precio pagado').fill('25,50');
		await page.getByRole('button', { name: 'Guardar ingrediente' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(1);
		expect(guardar).toHaveBeenCalledWith({
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1.5,
			precioCentavos: 2550
		});
	});

	it('con el nombre repetido muestra el error, enfoca el campo y conserva lo escrito', async () => {
		const alFallar = vi.fn();
		const guardar = vi.fn(() => {
			throw new NombreRepetido();
		});
		render(FormularioDeIngrediente, { moneda, onGuardado: guardar, alFallar });

		await page.getByLabelText('Nombre').fill('Harina');
		await page.getByLabelText('Cantidad comprada').fill('1,500');
		await page.getByLabelText('Precio pagado').fill('25,50');
		await page.getByRole('button', { name: 'Guardar ingrediente' }).click();
		await expect
			.element(page.getByText('Ese nombre ya está en uso. Escribe otro.'))
			.toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('nombre'));
		expect(document.getElementById('nombre')?.getAttribute('aria-invalid')).toBe('true');
		expect(document.getElementById('nombre')?.getAttribute('aria-describedby')).toBe(
			'nombre-error'
		);
		await expect.element(page.getByLabelText('Nombre')).toHaveValue('Harina');
		await expect.element(page.getByLabelText('Cantidad comprada')).toHaveValue('1,500');
		await expect.element(page.getByLabelText('Precio pagado')).toHaveValue('25,50');
		expect(alFallar).toHaveBeenCalledTimes(1);
	});

	it('lee la coma de miles en la cantidad y en el precio', async () => {
		const guardar = vi.fn();
		render(FormularioDeIngrediente, { moneda, onGuardado: guardar });

		await page.getByLabelText('Nombre').fill('Harina');
		await page.getByLabelText('Cantidad comprada').fill('1,500');
		await page.getByLabelText('Precio pagado').fill('1,500');
		await page.getByRole('button', { name: 'Guardar ingrediente' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(1);
		expect(guardar).toHaveBeenCalledWith({
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1500,
			precioCentavos: 150000
		});
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(FormularioDeIngrediente, { moneda, onGuardado: () => undefined });

		const resultado = await axe.run(document.body);
		expect(resultado.violations).toEqual([]);
	});

	it('oculta la etiqueta y nombra el campo de texto y el selector una sola vez', async () => {
		render(FormularioDeIngrediente, { moneda, onGuardado: () => undefined });

		const etiquetaNombre = document.getElementById('nombre-etiqueta');
		expect(etiquetaNombre?.getAttribute('for')).toBe('nombre');
		expect(etiquetaNombre?.getAttribute('aria-hidden')).toBe('true');
		await expect
			.element(page.getByLabelText('Nombre'))
			.toHaveAttribute('aria-labelledby', 'nombre-etiqueta');

		const etiquetaUnidad = document.getElementById('familia-etiqueta');
		expect(etiquetaUnidad?.getAttribute('for')).toBe('familia');
		expect(etiquetaUnidad?.getAttribute('aria-hidden')).toBe('true');
		await expect
			.element(page.getByRole('combobox', { name: 'Unidad de compra' }))
			.toHaveAttribute('aria-labelledby', 'familia-etiqueta');

		await page.getByRole('button', { name: 'Guardar ingrediente' }).click();
		await expect
			.element(page.getByLabelText('Nombre'))
			.toHaveAttribute('aria-describedby', 'nombre-error');
	});

	it('muestra el titulo por defecto', async () => {
		render(FormularioDeIngrediente, { moneda, onGuardado: () => undefined });
		await expect
			.element(page.getByRole('heading', { name: 'Agregar ingrediente' }))
			.toBeInTheDocument();
	});

	it('sin titulo nombra el formulario con el mismo texto', async () => {
		render(FormularioDeIngrediente, {
			moneda,
			onGuardado: () => undefined,
			mostrarTitulo: false
		});
		await expect
			.element(page.getByRole('heading', { name: 'Agregar ingrediente' }))
			.not.toBeInTheDocument();
		await expect
			.element(page.getByRole('form', { name: 'Agregar ingrediente' }))
			.toBeInTheDocument();
	});

	it('la unidad elegida por defecto no crea borrador y recupera lo escrito al volver', async () => {
		const primera = render(FormularioDeIngrediente, {
			moneda,
			borrador: 'ingrediente-nuevo',
			onGuardado: () => undefined
		});
		expect(borradorDeIngrediente()).toBeUndefined();
		await page.getByRole('combobox', { name: 'Unidad de compra' }).selectOptions('volumen');
		await page.getByLabelText('Nombre').fill('Leche');
		await page.getByLabelText('Cantidad comprada').fill('1000');
		await page.getByLabelText('Precio pagado').fill('25,50');
		await expect.poll(() => borradorDeIngrediente()).toBeDefined();
		await primera.unmount();

		const segunda = render(FormularioDeIngrediente, {
			moneda,
			borrador: 'ingrediente-nuevo',
			onGuardado: () => undefined
		});
		await expect
			.element(page.getByRole('combobox', { name: 'Unidad de compra' }))
			.toHaveValue('volumen');
		await expect.element(page.getByLabelText('Nombre')).toHaveValue('Leche');
		await expect.element(page.getByLabelText('Cantidad comprada')).toHaveValue('1000');
		await expect.element(page.getByLabelText('Precio pagado')).toHaveValue('25,50');
		await expect
			.element(page.getByText('Se recuperó lo que quedó sin guardar.'))
			.toBeInTheDocument();

		await page.getByRole('button', { name: 'Guardar ingrediente' }).click();
		await expect.poll(() => borradorDeIngrediente()).toBeUndefined();
		await expect.element(page.getByLabelText('Nombre')).toHaveValue('');
		await segunda.unmount();
	});

	it('al guardar un ingrediente y escribir el segundo, el segundo se recupera al volver', async () => {
		const primera = render(FormularioDeIngrediente, {
			moneda,
			borrador: 'ingrediente-nuevo',
			onGuardado: () => undefined
		});
		await page.getByLabelText('Nombre').fill('Harina');
		await page.getByLabelText('Cantidad comprada').fill('1000');
		await page.getByLabelText('Precio pagado').fill('50');
		await page.getByRole('button', { name: 'Guardar ingrediente' }).click();
		await expect.poll(() => borradorDeIngrediente()).toBeUndefined();

		await page.getByLabelText('Nombre').fill('Azúcar');
		await page.getByLabelText('Cantidad comprada').fill('500');
		await expect.poll(() => borradorDeIngrediente()).toBeDefined();
		await primera.unmount();

		render(FormularioDeIngrediente, {
			moneda,
			borrador: 'ingrediente-nuevo',
			onGuardado: () => undefined
		});
		await expect.element(page.getByLabelText('Nombre')).toHaveValue('Azúcar');
		await expect.element(page.getByLabelText('Cantidad comprada')).toHaveValue('500');
	});
});
