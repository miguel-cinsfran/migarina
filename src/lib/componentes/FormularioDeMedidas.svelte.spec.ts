import axe from 'axe-core';
import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { MEDIDAS_DE_FABRICA } from '$lib/dominio/medidas';
import type { Medidas } from '$lib/dominio/tipos';
import { M } from '$lib/mensajes/ui';
import FormularioDeMedidas from './FormularioDeMedidas.svelte';

const medidas: Medidas = { tazaMl: 250, cucharadaMl: 20, cucharaditaMl: 6, uso: 'ambas' };
const sinRegion = { rules: { region: { enabled: false } } };

describe('FormularioDeMedidas', () => {
	it('muestra el grupo, los tres campos decimales y los dos botones', async () => {
		render(FormularioDeMedidas, { medidas, onGuardado: () => undefined });

		await expect.element(page.getByText(M.medidas.leyendaUso)).toBeInTheDocument();
		await expect
			.element(page.getByRole('radio', { name: M.medidas.opcionGramos }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('radio', { name: M.medidas.opcionTazas }))
			.toBeInTheDocument();
		await expect.element(page.getByRole('radio', { name: M.medidas.opcionAmbas })).toBeChecked();
		for (const id of ['taza-ml', 'cucharada-ml', 'cucharadita-ml']) {
			const campo = document.getElementById(id);
			expect(campo).toHaveAttribute('type', 'text');
			expect(campo).toHaveAttribute('inputmode', 'decimal');
			expect(campo).not.toHaveAttribute('pattern');
		}
		expect(page.getByLabelText(M.medidas.etiquetaTazaMl).element()).toHaveValue('250');
		expect(page.getByLabelText(M.medidas.etiquetaCucharadaMl).element()).toHaveValue('20');
		expect(page.getByLabelText(M.medidas.etiquetaCucharaditaMl).element()).toHaveValue('6');
		await expect
			.element(page.getByRole('button', { name: M.comun.botonGuardarCambios }))
			.not.toBeDisabled();
		await expect
			.element(page.getByRole('button', { name: M.medidas.botonFabrica }))
			.not.toBeDisabled();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('guarda la opción elegida y los tres valores escritos', async () => {
		const guardar = vi.fn();
		render(FormularioDeMedidas, { medidas, onGuardado: guardar });

		await page.getByRole('radio', { name: M.medidas.opcionTazas }).click();
		await page.getByLabelText(M.medidas.etiquetaTazaMl).fill('260');
		await page.getByLabelText(M.medidas.etiquetaCucharadaMl).fill('18');
		await page.getByLabelText(M.medidas.etiquetaCucharaditaMl).fill('4.5');
		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();

		expect(guardar).toHaveBeenCalledExactlyOnceWith({
			tazaMl: 260,
			cucharadaMl: 18,
			cucharaditaMl: 4.5,
			uso: 'tazas'
		});
	});

	it('vacío y cero no guardan y dejan el foco en el primer campo inválido', async () => {
		const guardar = vi.fn();
		render(FormularioDeMedidas, { medidas, onGuardado: guardar });

		await page.getByLabelText(M.medidas.etiquetaTazaMl).fill('');
		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();

		await expect.element(page.getByText(M.comun.errorCantidadPositiva)).toBeInTheDocument();
		expect(guardar).not.toHaveBeenCalled();
		expect(document.activeElement).toBe(document.getElementById('taza-ml'));
		expect(document.getElementById('taza-ml')).toHaveAttribute('aria-invalid', 'true');
		expect(document.getElementById('taza-ml')).toHaveAttribute('aria-describedby', 'taza-ml-error');

		await page.getByLabelText(M.medidas.etiquetaTazaMl).fill('0');
		await page.getByLabelText(M.medidas.etiquetaCucharadaMl).fill('0');
		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();

		expect(guardar).not.toHaveBeenCalled();
		expect(document.activeElement).toBe(document.getElementById('taza-ml'));
		expect(document.getElementById('cucharada-ml')).toHaveAttribute(
			'aria-describedby',
			'cucharada-ml-error'
		);
	});

	it('las medidas de fábrica reponen los campos, conservan la opción y dejan el foco en el botón', async () => {
		const guardar = vi.fn();
		render(FormularioDeMedidas, { medidas, onGuardado: guardar });

		await page.getByRole('radio', { name: M.medidas.opcionTazas }).click();
		await page.getByLabelText(M.medidas.etiquetaTazaMl).fill('300');
		const boton = page.getByRole('button', { name: M.medidas.botonFabrica });
		await boton.click();

		expect(page.getByLabelText(M.medidas.etiquetaTazaMl).element()).toHaveValue(
			String(MEDIDAS_DE_FABRICA.tazaMl)
		);
		expect(page.getByLabelText(M.medidas.etiquetaCucharadaMl).element()).toHaveValue(
			String(MEDIDAS_DE_FABRICA.cucharadaMl)
		);
		expect(page.getByLabelText(M.medidas.etiquetaCucharaditaMl).element()).toHaveValue(
			String(MEDIDAS_DE_FABRICA.cucharaditaMl)
		);
		await expect.element(page.getByRole('radio', { name: M.medidas.opcionTazas })).toBeChecked();
		expect(guardar).toHaveBeenCalledExactlyOnceWith({ ...MEDIDAS_DE_FABRICA, uso: 'tazas' });
		expect(document.activeElement).toBe(boton.element());
	});
});
