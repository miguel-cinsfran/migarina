import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import type { ItemDeMercado } from '$lib/dominio/mercado';
import { M } from '$lib/mensajes/ui';
import FormularioDeLoQueHay from './FormularioDeLoQueHay.svelte';

const sinRegion = { rules: { region: { enabled: false } } };

const ingredientes: ItemDeMercado[] = [
	{ ingredienteId: 'harina', nombre: 'Harina', familia: 'peso', cantidad: 1500, costoCc: 75000 },
	{ ingredienteId: 'leche', nombre: 'Leche', familia: 'volumen', cantidad: 500, costoCc: 20000 },
	{ ingredienteId: 'huevo', nombre: 'Huevo', familia: 'conteo', cantidad: 2, costoCc: 10000 }
];

describe('FormularioDeLoQueHay', () => {
	it('muestra un campo decimal por ingrediente con su unidad y su ayuda', async () => {
		render(FormularioDeLoQueHay, { ingredientes, onGuardar: vi.fn() });

		await expect
			.element(page.getByRole('textbox', { name: 'Harina, en gramos' }))
			.toBeInTheDocument();
		await expect.element(page.getByText('Hacen falta 1.5 kilos.')).toBeInTheDocument();
		await expect
			.element(page.getByRole('textbox', { name: 'Leche, en mililitros' }))
			.toBeInTheDocument();
		await expect.element(page.getByText('Hacen falta 500 mililitros.')).toBeInTheDocument();
		await expect
			.element(page.getByRole('textbox', { name: 'Huevo, en unidades' }))
			.toBeInTheDocument();
		await expect.element(page.getByText('Hacen falta 2 unidades.')).toBeInTheDocument();
		expect(document.querySelector('form')?.hasAttribute('aria-label')).toBe(false);
		expect([...document.querySelectorAll('input[type="number"]')]).toEqual([]);
		const campos = [...document.querySelectorAll('input')];
		for (const campo of campos) {
			expect(campo.getAttribute('inputmode')).toBe('decimal');
			expect(campo.getAttribute('pattern')).toBeNull();
		}
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('trae lo escrito, acepta cero y más de lo necesario, y omite los vacíos', async () => {
		const onGuardar = vi.fn();
		render(FormularioDeLoQueHay, {
			ingredientes,
			valores: { harina: '500', huevo: '0' },
			onGuardar
		});

		await expect
			.element(page.getByRole('textbox', { name: 'Harina, en gramos' }))
			.toHaveValue('500');
		await expect
			.element(page.getByRole('textbox', { name: 'Huevo, en unidades' }))
			.toHaveValue('0');
		await page.getByRole('textbox', { name: 'Leche, en mililitros' }).fill('800');
		await page.getByRole('button', { name: M.mercado.botonGuardar }).click();

		expect(onGuardar).toHaveBeenCalledWith({ harina: 500, leche: 800, huevo: 0 });
	});

	it('enfoca el primer campo inválido, le asocia el mensaje y avisa al fallar', async () => {
		const onGuardar = vi.fn();
		const alFallar = vi.fn();
		render(FormularioDeLoQueHay, { ingredientes, onGuardar, alFallar });

		await page.getByRole('textbox', { name: 'Harina, en gramos' }).fill('mucho');
		await page.getByRole('button', { name: M.mercado.botonGuardar }).click();

		const campo = page.getByRole('textbox', { name: 'Harina, en gramos' }).element();
		expect(document.activeElement).toBe(campo);
		expect(campo.getAttribute('aria-invalid')).toBe('true');
		const descrito = (campo.getAttribute('aria-describedby') ?? '').split(' ');
		expect(descrito.map((id) => document.getElementById(id)?.textContent)).toContain(
			M.mercado.errorCantidadValida
		);
		expect(alFallar).toHaveBeenCalledOnce();
		expect(onGuardar).not.toHaveBeenCalled();
	});
});
