import { page } from 'vitest/browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { obtenerAvisoVisible, resetearAvisoVisible } from '$lib/a11y/avisar.svelte';
import { MONEDAS } from '$lib/dominio/monedas';
import type { Ajustes } from '$lib/datos/consultas';
import FormularioDeAjustes from './FormularioDeAjustes.svelte';

const ajustes: Ajustes = {
	id: 1,
	moneda: MONEDAS.MXN,
	recargoPorciento: 50,
	sonidos: true,
	recordatorios: { entregas: false, cobros: false, respaldo: false }
};

function propiedades(datosCargados = false) {
	return {
		ajustes,
		datosCargados,
		onCambiarMoneda: vi.fn(),
		onGuardarAjustes: vi.fn()
	};
}

beforeEach(() => {
	resetearAvisoVisible();
});

describe('FormularioDeAjustes', () => {
	it('usa campos de texto numéricos', async () => {
		render(FormularioDeAjustes, propiedades());
		for (const etiqueta of [
			'Recargo general, en por ciento',
			'Redondeo del precio de venta, en pesos mexicanos'
		]) {
			await expect.element(page.getByLabelText(etiqueta)).toHaveAttribute('type', 'text');
			await expect.element(page.getByLabelText(etiqueta)).toHaveAttribute('inputmode', 'decimal');
		}
	});

	it('no deshabilita sus botones', async () => {
		render(FormularioDeAjustes, propiedades());
		for (const boton of await page.getByRole('button').all()) {
			expect(boton).not.toBeDisabled();
		}
	});

	it('no cambia la moneda si hay datos cargados', async () => {
		const props = propiedades(true);
		render(FormularioDeAjustes, props);
		await page.getByLabelText('Moneda').selectOptions('PYG');
		await page.getByRole('button', { name: 'Aplicar moneda' }).click();
		expect(props.onCambiarMoneda).not.toHaveBeenCalled();
		expect(obtenerAvisoVisible()?.mensaje).toBe(
			'La moneda no se puede cambiar mientras haya ingredientes o recetas. ' +
				'Los precios guardados no se convierten.'
		);
		expect(obtenerAvisoVisible()?.tipo).toBe('error');
	});

	it('cambia la moneda cuando no hay datos cargados', async () => {
		const props = propiedades();
		render(FormularioDeAjustes, props);
		await page.getByLabelText('Moneda').selectOptions('PYG');
		await page.getByRole('button', { name: 'Aplicar moneda' }).click();
		expect(props.onCambiarMoneda).toHaveBeenCalledWith(MONEDAS.PYG);
	});

	// La puerta de atras: elegir otra moneda en el desplegable y guardar el
	// redondeo escribia la moneda entera, saltandose la regla que impide
	// cambiarla con datos cargados.
	it('guardar el redondeo no cambia la moneda elegida sin aplicar', async () => {
		const props = propiedades(true);
		render(FormularioDeAjustes, props);
		await page.getByLabelText('Moneda').selectOptions('PYG');
		await page.getByLabelText('Redondeo del precio de venta, en pesos mexicanos').fill('0,50');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		expect(props.onGuardarAjustes).toHaveBeenCalledWith({
			recargoPorciento: 50,
			moneda: { ...MONEDAS.MXN, multiploRedondeoCentavos: 50 }
		});
	});

	it('guarda el recargo interpretado', async () => {
		const props = propiedades();
		render(FormularioDeAjustes, props);
		await page.getByLabelText('Recargo general, en por ciento').fill('60');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		expect(props.onGuardarAjustes).toHaveBeenCalledWith(
			expect.objectContaining({ recargoPorciento: 60 })
		);
	});

	it('guarda el recargo 0 para vender al costo sin marcar el campo', async () => {
		const props = propiedades();
		render(FormularioDeAjustes, props);
		await page.getByLabelText('Recargo general, en por ciento').fill('0');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		expect(props.onGuardarAjustes).toHaveBeenCalledWith(
			expect.objectContaining({ recargoPorciento: 0 })
		);
		expect(page.getByLabelText('Recargo general, en por ciento').element()).not.toHaveAttribute(
			'aria-invalid',
			'true'
		);
	});

	it('rechaza el recargo negativo con mensaje y sin guardar', async () => {
		const props = propiedades();
		render(FormularioDeAjustes, props);
		await page.getByLabelText('Recargo general, en por ciento').fill('-3');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		expect(props.onGuardarAjustes).not.toHaveBeenCalled();
		await expect.element(page.getByText('Escribe un recargo válido')).toBeInTheDocument();
	});

	it('guarda el redondeo en unidades mínimas', async () => {
		const props = propiedades();
		render(FormularioDeAjustes, props);
		await page.getByLabelText('Redondeo del precio de venta, en pesos mexicanos').fill('0,50');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		expect(props.onGuardarAjustes).toHaveBeenCalledWith({
			recargoPorciento: 50,
			moneda: { ...MONEDAS.MXN, multiploRedondeoCentavos: 50 }
		});
	});

	it('tiene un solo botón para guardar los dos números', async () => {
		render(FormularioDeAjustes, propiedades());
		await expect.element(page.getByRole('button', { name: 'Guardar cambios' })).toBeInTheDocument();
		expect(await page.getByRole('button').all()).toHaveLength(2);
	});

	it('con un dato inválido no guarda nada y lleva el foco al primero', async () => {
		const props = propiedades();
		render(FormularioDeAjustes, props);
		await page.getByLabelText('Recargo general, en por ciento').fill('-3');
		await page.getByLabelText('Redondeo del precio de venta, en pesos mexicanos').fill('abc');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		expect(props.onGuardarAjustes).not.toHaveBeenCalled();
		await expect.element(page.getByLabelText('Recargo general, en por ciento')).toHaveFocus();
		await expect.element(page.getByText('Escribe un recargo válido')).toBeInTheDocument();
		await page.getByLabelText('Recargo general, en por ciento').fill('60');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		expect(props.onGuardarAjustes).not.toHaveBeenCalled();
		await expect
			.element(page.getByLabelText('Redondeo del precio de venta, en pesos mexicanos'))
			.toHaveFocus();
		await expect.element(page.getByText('Escribe un redondeo válido')).toBeInTheDocument();
	});

	it('escribe la moneda en plural en las etiquetas con guaraní', async () => {
		render(FormularioDeAjustes, {
			...propiedades(),
			ajustes: { ...ajustes, moneda: MONEDAS.PYG }
		});
		await expect
			.element(page.getByLabelText('Redondeo del precio de venta, en guaraníes'))
			.toBeInTheDocument();
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(FormularioDeAjustes, propiedades());
		expect((await axe.run(document.body)).violations).toEqual([]);
	});
});
