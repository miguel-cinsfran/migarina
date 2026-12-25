import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { MONEDAS } from '$lib/dominio/monedas';
import FormularioDeNegocio from './FormularioDeNegocio.svelte';

const sinRegion = { rules: { region: { enabled: false } } };
const propiedades = (extra: Record<string, unknown> = {}) => ({
	moneda: MONEDAS.MXN,
	onGuardado: () => undefined,
	onOtrosPaises: () => undefined,
	...extra
});

describe('FormularioDeNegocio', () => {
	it('muestra los campos, la ayuda asociada, el país de la moneda y el interruptor apagado', async () => {
		render(FormularioDeNegocio, propiedades());

		await expect
			.element(page.getByRole('textbox', { name: 'Nombre del negocio, opcional' }))
			.toBeInTheDocument();
		const comoPagar = page.getByRole('textbox', { name: 'Cómo te pagan, opcional' });
		await expect.element(comoPagar).toBeInTheDocument();
		expect(comoPagar.element().getAttribute('aria-describedby')).toBe('negocio-como-pagar-ayuda');
		await expect
			.element(page.getByText('Por ejemplo, los datos de tu cuenta.'))
			.toBeInTheDocument();
		const pais = page.getByRole('combobox', { name: 'País de tus clientes' });
		await expect.element(pais).toHaveValue('MX');
		expect(
			[...pais.element().querySelectorAll('option')].map((opcion) => opcion.textContent)
		).toEqual(['México', 'Paraguay']);
		await expect
			.element(page.getByRole('switch', { name: 'Clientes de otros países' }))
			.toHaveAttribute('aria-checked', 'false');
		await expect.element(page.getByRole('button', { name: 'Guardar cambios' })).toBeInTheDocument();
		expect(document.querySelector('section[aria-label]')).toBeNull();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('guarda los textos y el país elegido, y guarda nulo si vuelve al de la moneda', async () => {
		const guardar = vi.fn();
		render(FormularioDeNegocio, propiedades({ onGuardado: guardar }));

		await page.getByRole('textbox', { name: 'Nombre del negocio, opcional' }).fill('Dulces Abril');
		await page
			.getByRole('textbox', { name: 'Cómo te pagan, opcional' })
			.fill('Transferencia a la cuenta 1234');
		await page.getByRole('combobox', { name: 'País de tus clientes' }).selectOptions('PY');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(1);
		expect(guardar).toHaveBeenLastCalledWith({
			nombre: 'Dulces Abril',
			comoPagar: 'Transferencia a la cuenta 1234',
			pais: 'PY'
		});

		await page.getByRole('combobox', { name: 'País de tus clientes' }).selectOptions('MX');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(2);
		expect(guardar).toHaveBeenLastCalledWith({
			nombre: 'Dulces Abril',
			comoPagar: 'Transferencia a la cuenta 1234',
			pais: null
		});
	});

	it('guarda el interruptor al tocarlo sin esperar al botón', async () => {
		const otrosPaises = vi.fn();
		const guardar = vi.fn();
		render(FormularioDeNegocio, propiedades({ onOtrosPaises: otrosPaises, onGuardado: guardar }));

		const interruptor = page.getByRole('switch', { name: 'Clientes de otros países' });
		await interruptor.click();
		await expect.poll(() => otrosPaises.mock.calls.length).toBe(1);
		expect(otrosPaises).toHaveBeenLastCalledWith(true);
		await interruptor.click();
		await expect.poll(() => otrosPaises.mock.calls.length).toBe(2);
		expect(otrosPaises).toHaveBeenLastCalledWith(false);
		expect(guardar).not.toHaveBeenCalled();
	});

	it('carga el nombre, cómo pagar y el país guardado', async () => {
		const guardar = vi.fn();
		render(
			FormularioDeNegocio,
			propiedades({
				negocio: {
					nombre: 'Dulces Abril',
					comoPagar: 'Transferencia',
					pais: 'PY',
					otrosPaises: true
				},
				onGuardado: guardar
			})
		);

		await expect
			.element(page.getByRole('textbox', { name: 'Nombre del negocio, opcional' }))
			.toHaveValue('Dulces Abril');
		await expect
			.element(page.getByRole('textbox', { name: 'Cómo te pagan, opcional' }))
			.toHaveValue('Transferencia');
		await expect
			.element(page.getByRole('combobox', { name: 'País de tus clientes' }))
			.toHaveValue('PY');
		await expect
			.element(page.getByRole('switch', { name: 'Clientes de otros países' }))
			.toHaveAttribute('aria-checked', 'true');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(1);
		expect(guardar).toHaveBeenCalledWith({
			nombre: 'Dulces Abril',
			comoPagar: 'Transferencia',
			pais: 'PY'
		});
	});
});
