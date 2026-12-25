import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import type { Moneda, Trabajo } from '$lib/dominio/tipos';
import { M } from '$lib/mensajes/ui';
import FormularioDeTrabajo from './FormularioDeTrabajo.svelte';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };
const trabajo: Trabajo = {
	porHoraCentavos: 6000,
	gastosDelMesCentavos: 60000,
	horasDelMes: 60
};

describe('FormularioDeTrabajo', () => {
	it('muestra los tres campos decimales, la ayuda de gastos y no deshabilita guardar', async () => {
		render(FormularioDeTrabajo, { moneda, onGuardado: () => undefined });
		for (const id of ['por-hora', 'gastos-del-mes', 'horas-del-mes']) {
			const campo = document.getElementById(id);
			expect(campo).toHaveAttribute('type', 'text');
			expect(campo).toHaveAttribute('inputmode', 'decimal');
			expect(campo).not.toHaveAttribute('pattern');
		}
		await expect.element(page.getByText('Luz, gas, internet, alquiler.')).toBeInTheDocument();
		const gastos = document.getElementById('gastos-del-mes');
		expect(gastos?.getAttribute('aria-describedby')).toBe('gastos-del-mes-ayuda');
		const ayuda = document.getElementById('gastos-del-mes-ayuda');
		expect(ayuda?.textContent).toBe('Luz, gas, internet, alquiler.');
		expect(ayuda?.getAttribute('aria-hidden')).toBe('true');
		await expect
			.element(page.getByRole('button', { name: M.comun.botonGuardarCambios }))
			.not.toBeDisabled();
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('con gastos escritos y sin horas pone el error en las horas y enfoca ese campo', async () => {
		const guardar = vi.fn();
		render(FormularioDeTrabajo, { moneda, onGuardado: guardar });
		await page.getByLabelText('Gastos fijos del mes').fill('600.00');
		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();

		await expect
			.element(page.getByText('Escribe cuántas horas trabajas al mes'))
			.toBeInTheDocument();
		expect(guardar).not.toHaveBeenCalled();
		expect(document.activeElement).toBe(document.getElementById('horas-del-mes'));
		expect(document.getElementById('horas-del-mes')).toHaveAttribute('aria-invalid', 'true');
		expect(document.getElementById('horas-del-mes')).toHaveAttribute(
			'aria-describedby',
			'horas-del-mes-error'
		);
	});

	it('enfoca el primer campo inválido cuando el dinero está mal escrito', async () => {
		const guardar = vi.fn();
		render(FormularioDeTrabajo, { moneda, onGuardado: guardar });
		await page.getByLabelText('Cuánto quieres ganar por hora').fill('abc');
		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();

		expect(document.activeElement).toBe(document.getElementById('por-hora'));
		expect(guardar).not.toHaveBeenCalled();
	});

	it('en el error de gastos conserva la ayuda asociada al campo', async () => {
		render(FormularioDeTrabajo, { moneda, onGuardado: () => undefined });
		await page.getByLabelText('Gastos fijos del mes').fill('abc');
		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();

		expect(document.getElementById('gastos-del-mes')?.getAttribute('aria-describedby')).toBe(
			'gastos-del-mes-ayuda gastos-del-mes-error'
		);
	});

	it('guarda los tres datos en centavos y horas decimales', async () => {
		const guardar = vi.fn();
		render(FormularioDeTrabajo, { moneda, onGuardado: guardar });
		await page.getByLabelText('Cuánto quieres ganar por hora').fill('60.00');
		await page.getByLabelText('Gastos fijos del mes').fill('600.00');
		await page.getByLabelText('Horas de trabajo al mes').fill('60');
		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();

		expect(guardar).toHaveBeenCalledWith(trabajo);
	});

	it('guardar todo vacío borra el dato', async () => {
		const guardar = vi.fn();
		render(FormularioDeTrabajo, { moneda, trabajo, onGuardado: guardar });
		await page.getByLabelText('Cuánto quieres ganar por hora').fill('');
		await page.getByLabelText('Gastos fijos del mes').fill('');
		await page.getByLabelText('Horas de trabajo al mes').fill('');
		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();

		expect(guardar).toHaveBeenCalledWith(undefined);
	});

	it('arranca con el dato guardado', () => {
		render(FormularioDeTrabajo, { moneda, trabajo, onGuardado: () => undefined });
		expect(page.getByLabelText('Cuánto quieres ganar por hora').element()).toHaveValue('60.00');
		expect(page.getByLabelText('Gastos fijos del mes').element()).toHaveValue('600.00');
		expect(page.getByLabelText('Horas de trabajo al mes').element()).toHaveValue('60');
	});
});
