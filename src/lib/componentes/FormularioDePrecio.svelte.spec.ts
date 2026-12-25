import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import FormularioDePrecio from './FormularioDePrecio.svelte';

const moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };
const sinRegion = { rules: { region: { enabled: false } } };

describe('FormularioDePrecio', () => {
	it('ofrece el grupo de opciones y asocia la ayuda del recargo al campo', async () => {
		render(FormularioDePrecio, {
			moneda,
			recargoGeneral: 40,
			recargoPorciento: null,
			precioDeHoy: 3550,
			onGuardado: () => undefined
		});

		await expect.element(page.getByText('Cómo se pone el precio')).toBeInTheDocument();
		await expect.element(page.getByRole('radio', { name: 'Con recargo' })).toBeChecked();
		await expect.element(page.getByRole('radio', { name: 'Precio fijo' })).toBeInTheDocument();
		const recargo = page.getByRole('textbox', {
			name: 'Recargo propio, en por ciento, opcional'
		});
		await expect.element(recargo).toBeInTheDocument();
		expect(recargo.element().getAttribute('aria-describedby')).toBe('precio-recargo-ayuda');
		expect(document.getElementById('precio-recargo-ayuda')?.textContent).toBe(
			'Vacío usa el de Configuración: 40 por ciento.'
		);
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('cambia de campo sin mover el foco ni anunciar y conserva lo escrito en ambos', async () => {
		render(FormularioDePrecio, {
			moneda,
			recargoGeneral: 40,
			recargoPorciento: null,
			precioDeHoy: 3550,
			onGuardado: () => undefined
		});

		await page.getByRole('textbox', { name: 'Recargo propio, en por ciento, opcional' }).fill('60');
		const fijo = page.getByRole('radio', { name: 'Precio fijo' });
		await fijo.click();
		expect(document.activeElement).toBe(fijo.element());
		expect(document.getElementById('live-polite')?.textContent ?? '').toBe('');
		await expect
			.element(page.getByRole('textbox', { name: 'Precio de venta' }))
			.toHaveValue('35.50');

		await page.getByRole('textbox', { name: 'Precio de venta' }).fill('35.00');
		const recargo = page.getByRole('radio', { name: 'Con recargo' });
		await recargo.click();
		expect(document.activeElement).toBe(recargo.element());
		await expect
			.element(page.getByRole('textbox', { name: 'Recargo propio, en por ciento, opcional' }))
			.toHaveValue('60');

		await fijo.click();
		await expect
			.element(page.getByRole('textbox', { name: 'Precio de venta' }))
			.toHaveValue('35.00');
	});

	it('rechaza un precio vacío o cero, muestra el error y enfoca el campo', async () => {
		const guardar = vi.fn();
		render(FormularioDePrecio, {
			moneda,
			recargoGeneral: 40,
			recargoPorciento: null,
			precioDeHoy: 3550,
			onGuardado: guardar
		});

		await page.getByRole('radio', { name: 'Precio fijo' }).click();
		await page.getByRole('textbox', { name: 'Precio de venta' }).fill('');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		await expect.element(page.getByText('Escribe un precio válido')).toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('precio-fijo'));
		expect(document.getElementById('precio-fijo')).toHaveAttribute('aria-invalid', 'true');
		expect(document.getElementById('precio-fijo')).toHaveAttribute(
			'aria-describedby',
			'precio-fijo-error'
		);
		expect(guardar).not.toHaveBeenCalled();

		await page.getByRole('textbox', { name: 'Precio de venta' }).fill('0');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		await expect.element(page.getByText('Escribe un precio válido')).toBeInTheDocument();
		expect(guardar).not.toHaveBeenCalled();
	});

	it('guarda el precio fijo y al volver a recargo borra el fijo', async () => {
		const guardar = vi.fn();
		render(FormularioDePrecio, {
			moneda,
			recargoGeneral: 40,
			recargoPorciento: 60,
			precioFijoCentavos: 3500,
			precioDeHoy: 3550,
			onGuardado: guardar
		});

		await expect.element(page.getByRole('radio', { name: 'Precio fijo' })).toBeChecked();
		expect(page.getByRole('textbox', { name: 'Precio de venta' }).element()).toHaveValue('35.00');
		await page.getByRole('textbox', { name: 'Precio de venta' }).fill('40.00');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(1);
		expect(guardar).toHaveBeenLastCalledWith({
			recargoPorciento: 60,
			precioFijoCentavos: 4000
		});

		await page.getByRole('radio', { name: 'Con recargo' }).click();
		expect(
			page.getByRole('textbox', { name: 'Recargo propio, en por ciento, opcional' }).element()
		).toHaveValue('60');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		expect(guardar).toHaveBeenLastCalledWith({
			recargoPorciento: 60,
			precioFijoCentavos: null
		});
	});

	it('con precio fijo conserva el recargo propio si el campo está vacío o mal escrito', async () => {
		const guardar = vi.fn();
		render(FormularioDePrecio, {
			moneda,
			recargoGeneral: 40,
			recargoPorciento: 60,
			precioFijoCentavos: 3500,
			precioDeHoy: 3550,
			onGuardado: guardar
		});

		const campoRecargo = page.getByRole('textbox', {
			name: 'Recargo propio, en por ciento, opcional'
		});
		await page.getByRole('radio', { name: 'Con recargo' }).click();
		await campoRecargo.fill('');
		await page.getByRole('radio', { name: 'Precio fijo' }).click();
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(1);
		expect(guardar).toHaveBeenLastCalledWith({
			recargoPorciento: 60,
			precioFijoCentavos: 3500
		});

		await page.getByRole('radio', { name: 'Con recargo' }).click();
		await campoRecargo.fill('mucho');
		await page.getByRole('radio', { name: 'Precio fijo' }).click();
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		expect(guardar).toHaveBeenLastCalledWith({
			recargoPorciento: 60,
			precioFijoCentavos: 3500
		});

		await page.getByRole('radio', { name: 'Con recargo' }).click();
		await campoRecargo.fill('45');
		await page.getByRole('radio', { name: 'Precio fijo' }).click();
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		expect(guardar).toHaveBeenLastCalledWith({
			recargoPorciento: 45,
			precioFijoCentavos: 3500
		});
	});

	it('guarda el recargo vacío como null y no tiene violaciones de accesibilidad', async () => {
		const guardar = vi.fn();
		render(FormularioDePrecio, {
			moneda,
			recargoGeneral: 40,
			recargoPorciento: null,
			precioDeHoy: 3550,
			onGuardado: guardar
		});
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		expect(guardar).toHaveBeenCalledWith({ recargoPorciento: null, precioFijoCentavos: null });
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
