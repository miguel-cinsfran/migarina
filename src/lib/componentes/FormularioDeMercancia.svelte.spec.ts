import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { NombreRepetido } from '$lib/datos/consultas/comun';
import FormularioDeMercancia from './FormularioDeMercancia.svelte';

// Sin la regla region: suelto no hay main, y en la pantalla el formulario va dentro.
const sinRegion = { rules: { region: { enabled: false } } };

const inicial = { nombre: 'Platos' };

describe('FormularioDeMercancia', () => {
	it('pide solo el nombre y no deshabilita guardar', async () => {
		render(FormularioDeMercancia, { inicial, onGuardado: () => undefined });
		expect(document.getElementById('mercancia-recargo')).toBeNull();
		expect(page.getByLabelText('Recargo propio, en por ciento, opcional').elements()).toHaveLength(
			0
		);
		expect(document.getElementById('mercancia-nombre')).toHaveAttribute('type', 'text');
		await expect.element(page.getByRole('button', { name: 'Guardar cambios' })).not.toBeDisabled();
	});

	it('muestra el error del nombre y enfoca ese campo', async () => {
		render(FormularioDeMercancia, { inicial, onGuardado: () => undefined });
		await page.getByLabelText('Nombre').fill('');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		await expect.element(page.getByText('Escribe el nombre de la mercancía')).toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('mercancia-nombre'));
		expect(document.getElementById('mercancia-nombre')).toHaveAttribute('aria-invalid', 'true');
	});

	it('avisa una vez al fallar y no avisa al guardar', async () => {
		const alFallar = vi.fn();
		const guardar = vi.fn();
		render(FormularioDeMercancia, { inicial, onGuardado: guardar, alFallar });
		await page.getByLabelText('Nombre').fill('');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		expect(alFallar).toHaveBeenCalledTimes(1);

		await page.getByLabelText('Nombre').fill('Platos');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		expect(alFallar).toHaveBeenCalledTimes(1);
	});

	it('arranca con el nombre guardado y manda solo el nombre al guardar', async () => {
		const guardar = vi.fn();
		render(FormularioDeMercancia, { inicial, onGuardado: guardar });
		expect(page.getByLabelText('Nombre').element()).toHaveValue('Platos');
		await page.getByLabelText('Nombre').fill('Platos hondos');
		const boton = page.getByRole('button', { name: 'Guardar cambios' });
		(boton.element() as HTMLElement).focus();
		await boton.click();
		expect(guardar).toHaveBeenLastCalledWith({ nombre: 'Platos hondos' });
		expect(page.getByLabelText('Nombre').element()).toHaveValue('Platos hondos');
		expect(document.activeElement).toBe(boton.element());
	});

	it('con el nombre repetido muestra el error, enfoca el campo y conserva lo escrito', async () => {
		const alFallar = vi.fn();
		render(FormularioDeMercancia, {
			inicial,
			onGuardado: () => {
				throw new NombreRepetido();
			},
			alFallar
		});
		await page.getByLabelText('Nombre').fill('Tazas');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		await expect
			.element(page.getByText('Ese nombre ya está en uso. Escribe otro.'))
			.toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('mercancia-nombre'));
		expect(document.getElementById('mercancia-nombre')?.getAttribute('aria-invalid')).toBe('true');
		expect(document.getElementById('mercancia-nombre')?.getAttribute('aria-describedby')).toBe(
			'mercancia-nombre-error'
		);
		await expect.element(page.getByLabelText('Nombre')).toHaveValue('Tazas');
		expect(alFallar).toHaveBeenCalledTimes(1);
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(FormularioDeMercancia, { inicial, onGuardado: () => undefined });
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
