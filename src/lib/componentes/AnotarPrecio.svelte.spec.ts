import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import type { Moneda } from '$lib/dominio/tipos';
import AnotarPrecio from './AnotarPrecio.svelte';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };
const propiedades = {
	identificador: 'harina',
	moneda,
	cantidadInicial: 1000,
	unidad: 'gramos',
	onCancelado: vi.fn()
};

describe('AnotarPrecio', () => {
	it('muestra el título de nivel 2 y nombra el formulario con él', async () => {
		render(AnotarPrecio, { ...propiedades, onGuardado: vi.fn() });

		const titulo = page.getByRole('heading', { level: 2, name: 'Anotar precio nuevo' });
		await expect.element(titulo).toBeInTheDocument();
		await expect
			.element(page.getByRole('form', { name: 'Anotar precio nuevo' }))
			.toBeInTheDocument();
		expect(titulo.element().id).toBeTruthy();
		const formulario = page.getByRole('form').element();
		expect(formulario.getAttribute('aria-labelledby')).toBe(titulo.element().id);
		expect(formulario.getAttribute('aria-label')).toBeNull();
	});

	it('nombra el campo de cantidad con la unidad base', async () => {
		render(AnotarPrecio, { ...propiedades, onGuardado: vi.fn() });

		await expect
			.element(page.getByRole('textbox', { name: 'Cantidad comprada, en gramos', exact: true }))
			.toBeInTheDocument();
	});

	it('enfoca el precio al montarse y usa campos de texto numéricos', async () => {
		render(AnotarPrecio, { ...propiedades, onGuardado: vi.fn() });

		await expect.element(page.getByLabelText('Precio pagado')).toHaveAttribute('type', 'text');
		await expect
			.element(page.getByLabelText('Precio pagado'))
			.toHaveAttribute('inputmode', 'decimal');
		await expect.element(page.getByLabelText('Cantidad comprada')).toHaveAttribute('type', 'text');
		await expect
			.element(page.getByLabelText('Cantidad comprada'))
			.toHaveAttribute('inputmode', 'decimal');
		expect(document.activeElement).toBe(page.getByLabelText('Precio pagado').element());
	});

	it('pone Cancelar antes que Guardar precio en el DOM', async () => {
		render(AnotarPrecio, { ...propiedades, onGuardado: vi.fn() });

		const cancelar = page.getByRole('button', { name: 'Cancelar' }).element();
		const guardar = page.getByRole('button', { name: 'Guardar precio' }).element();
		expect(cancelar.compareDocumentPosition(guardar) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING
		);
	});

	it('no deshabilita guardar', async () => {
		render(AnotarPrecio, { ...propiedades, onGuardado: vi.fn() });

		await expect.element(page.getByRole('button', { name: 'Guardar precio' })).not.toBeDisabled();
	});

	it('valida el precio y devuelve el foco al campo', async () => {
		const guardar = vi.fn();
		render(AnotarPrecio, { ...propiedades, onGuardado: guardar });

		await page.getByRole('button', { name: 'Guardar precio' }).click();
		await expect.element(page.getByText('Escribe un precio válido')).toBeInTheDocument();
		expect(guardar).not.toHaveBeenCalled();
		expect(document.activeElement).toBe(page.getByLabelText('Precio pagado').element());
	});

	it('convierte el precio a centavos al guardar', async () => {
		const guardar = vi.fn();
		render(AnotarPrecio, { ...propiedades, onGuardado: guardar });

		await page.getByLabelText('Precio pagado').fill('550');
		await page.getByRole('button', { name: 'Guardar precio' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(1);
		expect(guardar).toHaveBeenCalledWith(55000, 1000);
	});

	it('guarda un precio con coma decimal', async () => {
		const guardar = vi.fn();
		render(AnotarPrecio, { ...propiedades, onGuardado: guardar });

		await page.getByLabelText('Precio pagado').fill('25,50');
		await page.getByRole('button', { name: 'Guardar precio' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(1);
		expect(guardar).toHaveBeenCalledWith(2550, 1000);
	});

	it('el volveratras cancela y lo marca como atendido', async () => {
		const alCancelar = vi.fn();
		render(AnotarPrecio, { ...propiedades, onGuardado: vi.fn(), onCancelado: alCancelar });

		const evento = new CustomEvent('volveratras', { cancelable: true });
		window.dispatchEvent(evento);
		expect(evento.defaultPrevented).toBe(true);
		expect(alCancelar).toHaveBeenCalledOnce();
	});

	it('con escucharAtras false el volveratras no se cancela', () => {
		const alCancelar = vi.fn();
		render(AnotarPrecio, {
			...propiedades,
			onGuardado: vi.fn(),
			onCancelado: alCancelar,
			escucharAtras: false
		});

		const evento = new CustomEvent('volveratras', { cancelable: true });
		window.dispatchEvent(evento);
		expect(evento.defaultPrevented).toBe(false);
		expect(alCancelar).not.toHaveBeenCalled();
	});

	it('desmontado el volveratras no se cancela', async () => {
		const vista = render(AnotarPrecio, {
			...propiedades,
			onGuardado: vi.fn(),
			onCancelado: vi.fn()
		});
		await vista.unmount();

		const evento = new CustomEvent('volveratras', { cancelable: true });
		window.dispatchEvent(evento);
		expect(evento.defaultPrevented).toBe(false);
	});

	it('acepta el precio con que empieza y lo convierte al guardar sin cambiar la cantidad', async () => {
		const guardar = vi.fn();
		render(AnotarPrecio, {
			...propiedades,
			precioInicial: 2550,
			cantidadInicial: 500,
			onGuardado: guardar
		});

		await expect.element(page.getByLabelText('Precio pagado')).toHaveValue('25.5');
		await expect.element(page.getByLabelText('Cantidad comprada')).toHaveValue('500');
		await page.getByRole('button', { name: 'Guardar precio' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(1);
		expect(guardar).toHaveBeenCalledWith(2550, 500);
	});

	it('no pisa lo escrito si cambian los valores iniciales o la moneda', async () => {
		const vista = render(AnotarPrecio, {
			...propiedades,
			precioInicial: 2550,
			cantidadInicial: 500,
			onGuardado: vi.fn()
		});
		await expect.element(page.getByLabelText('Precio pagado')).toHaveValue('25.5');
		await page.getByLabelText('Precio pagado').fill('99');

		await vista.rerender({
			...propiedades,
			moneda: { codigo: 'USD', decimales: 2, multiploRedondeoCentavos: 50 },
			precioInicial: 3000,
			cantidadInicial: 1000,
			onGuardado: vi.fn()
		});

		await expect.element(page.getByLabelText('Precio pagado')).toHaveValue('99');
		await expect.element(page.getByLabelText('Cantidad comprada')).toHaveValue('500');
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(AnotarPrecio, { ...propiedades, onGuardado: vi.fn() });

		const resultado = await axe.run(document.body);
		expect(resultado.violations).toEqual([]);
	});
});
