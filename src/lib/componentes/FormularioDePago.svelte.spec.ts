import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { M } from '$lib/mensajes/ui';
import type { Moneda } from '$lib/dominio/tipos';
import FormularioDePago from './FormularioDePago.svelte';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };
const fecha = new Date(2026, 11, 24).getTime();

function propiedades(extra: Record<string, unknown> = {}) {
	return {
		moneda,
		nombreAccesible: 'Pago',
		textoBoton: M.pedidos.botonGuardar,
		onGuardado: () => undefined,
		...extra
	};
}

function pulsar(elemento: Element) {
	(elemento as HTMLElement).click();
}

describe('FormularioDePago', () => {
	it('muestra Monto decimal y Fecha con la etiqueta oída una sola vez', async () => {
		render(FormularioDePago, propiedades({ montoInicial: 14000, fechaInicial: fecha }));

		const monto = page.getByLabelText('Monto');
		const campoFecha = page.getByLabelText('Fecha del pago');
		await expect.element(monto).toHaveAttribute('type', 'text');
		await expect.element(monto).toHaveAttribute('inputmode', 'decimal');
		await expect.element(monto).toHaveValue('140');
		await expect.element(campoFecha).toHaveAttribute('type', 'date');
		await expect.element(campoFecha).toHaveValue('2026-12-24');
		expect(document.getElementById('pago-fecha-etiqueta')?.getAttribute('aria-hidden')).toBe(
			'true'
		);
		expect(campoFecha.element().getAttribute('aria-labelledby')).toBe('pago-fecha-etiqueta');
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('guarda el monto en centavos y la fecha elegida', async () => {
		const onGuardado = vi.fn();
		render(FormularioDePago, propiedades({ onGuardado }));

		await page.getByLabelText('Monto').fill('50.50');
		await page.getByLabelText('Fecha del pago').fill('2026-12-24');
		pulsar(page.getByRole('button', { name: M.pedidos.botonGuardar }).element());
		await expect.poll(() => onGuardado.mock.calls.length).toBe(1);
		expect(onGuardado).toHaveBeenCalledWith({ montoCentavos: 5050, fecha });
	});

	it('con fecha vacía avisa, marca el campo y lleva el foco', async () => {
		const onGuardado = vi.fn();
		const alFallar = vi.fn();
		render(FormularioDePago, propiedades({ onGuardado, alFallar }));

		await page.getByLabelText('Monto').fill('50');
		pulsar(page.getByRole('button', { name: M.pedidos.botonGuardar }).element());
		await expect.element(page.getByText('Elige una fecha')).toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('pago-fecha'));
		expect(document.getElementById('pago-fecha')?.getAttribute('aria-invalid')).toBe('true');
		expect(document.getElementById('pago-fecha')?.getAttribute('aria-describedby')).toBe(
			'pago-fecha-error'
		);
		expect(alFallar).toHaveBeenCalledTimes(1);
		expect(onGuardado).not.toHaveBeenCalled();
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('con monto inválido o cero lleva el foco al monto', async () => {
		const onGuardado = vi.fn();
		render(FormularioDePago, propiedades({ onGuardado }));

		await page.getByLabelText('Monto').fill('0');
		await page.getByLabelText('Fecha del pago').fill('2026-12-24');
		pulsar(page.getByRole('button', { name: M.pedidos.botonGuardar }).element());
		await expect.element(page.getByText('Escribe un monto válido')).toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('pago-monto'));
		expect(onGuardado).not.toHaveBeenCalled();
	});

	it('mientras onGuardado no termina, otro envío no registra el pago dos veces', async () => {
		let terminar: (() => void) | undefined;
		const onGuardado = vi.fn(() => new Promise<void>((resolver) => (terminar = resolver)));
		render(FormularioDePago, propiedades({ onGuardado, montoInicial: 5000, fechaInicial: fecha }));

		const boton = page.getByRole('button', { name: M.pedidos.botonGuardar }).element();
		pulsar(boton);
		pulsar(boton);
		await expect.poll(() => onGuardado.mock.calls.length).toBe(1);
		terminar?.();
		expect(onGuardado).toHaveBeenCalledTimes(1);
	});

	it('toma el monto nuevo cuando cambia montoInicial', async () => {
		const vista = render(
			FormularioDePago,
			propiedades({ montoInicial: 14000, fechaInicial: fecha })
		);
		await expect.element(page.getByLabelText('Monto')).toHaveValue('140');
		await vista.rerender(propiedades({ montoInicial: 9000, fechaInicial: fecha }));
		await expect.element(page.getByLabelText('Monto')).toHaveValue('90');
	});

	it('no reescribe el monto mientras onGuardado sigue pendiente', async () => {
		let terminar: (() => void) | undefined;
		const onGuardado = vi.fn(() => new Promise<void>((resolver) => (terminar = resolver)));
		const vista = render(
			FormularioDePago,
			propiedades({ onGuardado, montoInicial: 14000, fechaInicial: fecha })
		);
		await page.getByLabelText('Monto').fill('50');
		pulsar(page.getByRole('button', { name: M.pedidos.botonGuardar }).element());
		await expect.poll(() => onGuardado.mock.calls.length).toBe(1);
		await vista.rerender(propiedades({ onGuardado, montoInicial: 9000, fechaInicial: fecha }));
		await expect.element(page.getByLabelText('Monto')).toHaveValue('50');
		terminar?.();
	});
});
