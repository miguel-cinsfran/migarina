import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { NombreRepetido } from '$lib/datos/consultas/comun';
import FormularioDeNombre from './FormularioDeNombre.svelte';

// Sin la regla region: suelto no hay main, y en la pantalla el formulario va dentro.
const sinRegion = { rules: { region: { enabled: false } } };

function propiedades(extra: Record<string, unknown> = {}) {
	return {
		etiqueta: 'Nombre',
		inicial: 'Harina',
		textoBoton: 'Guardar nombre',
		onGuardado: () => undefined,
		identificador: 'nombre',
		...extra
	};
}

describe('FormularioDeNombre', () => {
	it('muestra el campo con su valor y el boton', async () => {
		render(FormularioDeNombre, propiedades());

		await expect.element(page.getByRole('textbox', { name: 'Nombre' })).toHaveValue('Harina');
		await expect.element(page.getByRole('button', { name: 'Guardar nombre' })).toBeInTheDocument();
	});

	it('no deshabilita el boton si el nombre esta vacio', async () => {
		render(FormularioDeNombre, propiedades({ inicial: '' }));

		await expect.element(page.getByRole('button', { name: 'Guardar nombre' })).not.toBeDisabled();
	});

	it('con el campo vacio muestra el error y lleva el foco al campo', async () => {
		const alFallar = vi.fn();
		render(FormularioDeNombre, propiedades({ inicial: '', alFallar }));

		await page.getByRole('button', { name: 'Guardar nombre' }).click();
		await expect.element(page.getByText('Escribe un nombre')).toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('nombre'));
		expect(document.getElementById('nombre')?.getAttribute('aria-invalid')).toBe('true');
		expect(document.getElementById('nombre')?.getAttribute('aria-describedby')).toBe(
			'nombre-error'
		);
		expect(alFallar).toHaveBeenCalledTimes(1);
	});

	it('con solo espacios muestra el mismo error y avisa', async () => {
		const alFallar = vi.fn();
		render(FormularioDeNombre, propiedades({ inicial: '   ', alFallar }));

		await page.getByRole('button', { name: 'Guardar nombre' }).click();
		await expect.element(page.getByText('Escribe un nombre')).toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('nombre'));
		expect(alFallar).toHaveBeenCalledTimes(1);
	});

	it('al guardar bien llama con el nombre recortado y lo conserva en el campo', async () => {
		const guardar = vi.fn();
		render(FormularioDeNombre, propiedades({ inicial: '', onGuardado: guardar }));

		await page.getByRole('textbox', { name: 'Nombre' }).fill('  Harina integral  ');
		await page.getByRole('button', { name: 'Guardar nombre' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(1);
		expect(guardar).toHaveBeenCalledWith('Harina integral');
		await expect
			.element(page.getByRole('textbox', { name: 'Nombre' }))
			.toHaveValue('Harina integral');
	});

	it('al guardar bien el foco no se mueve del boton', async () => {
		render(FormularioDeNombre, propiedades({ inicial: 'Harina', onGuardado: () => undefined }));

		const boton = page.getByRole('button', { name: 'Guardar nombre' });
		await boton.click();
		await expect.poll(() => document.activeElement).toBe(boton.element());
		await expect.element(page.getByRole('textbox', { name: 'Nombre' })).toHaveValue('Harina');
	});

	it('con el nombre repetido muestra el error, enfoca el campo y conserva lo escrito', async () => {
		const alFallar = vi.fn();
		render(
			FormularioDeNombre,
			propiedades({
				alFallar,
				onGuardado: () => {
					throw new NombreRepetido();
				}
			})
		);

		await page.getByRole('textbox', { name: 'Nombre' }).fill('Azúcar morena');
		await page.getByRole('button', { name: 'Guardar nombre' }).click();
		await expect
			.element(page.getByText('Ese nombre ya está en uso. Escribe otro.'))
			.toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('nombre'));
		expect(document.getElementById('nombre')?.getAttribute('aria-invalid')).toBe('true');
		expect(document.getElementById('nombre')?.getAttribute('aria-describedby')).toBe(
			'nombre-error'
		);
		await expect
			.element(page.getByRole('textbox', { name: 'Nombre' }))
			.toHaveValue('Azúcar morena');
		expect(alFallar).toHaveBeenCalledTimes(1);
	});

	it('no tiene violaciones de accesibilidad al inicio ni con error', async () => {
		render(FormularioDeNombre, propiedades({ inicial: '' }));

		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
		await page.getByRole('button', { name: 'Guardar nombre' }).click();
		await expect.element(page.getByText('Escribe un nombre')).toBeInTheDocument();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
