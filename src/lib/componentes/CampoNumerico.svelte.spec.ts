import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import CampoNumerico from './CampoNumerico.svelte';

describe('CampoNumerico', () => {
	it('con decimal pide ese teclado y no pone pattern', async () => {
		render(CampoNumerico, { etiqueta: 'Precio', identificador: 'precio', teclado: 'decimal' });

		const campo = page.getByLabelText('Precio');
		await expect.element(campo).toHaveAttribute('type', 'text');
		await expect.element(campo).toHaveAttribute('inputmode', 'decimal');
		expect(campo.element()).not.toHaveAttribute('pattern');
	});

	it('con entero pide teclado numerico con pattern', async () => {
		render(CampoNumerico, { etiqueta: 'Piezas', identificador: 'piezas', teclado: 'entero' });

		const campo = page.getByLabelText('Piezas');
		await expect.element(campo).toHaveAttribute('type', 'text');
		await expect.element(campo).toHaveAttribute('inputmode', 'numeric');
		await expect.element(campo).toHaveAttribute('pattern', '[0-9]*');
	});

	it('oculta la etiqueta y nombra el campo una sola vez', async () => {
		render(CampoNumerico, {
			etiqueta: 'Precio',
			identificador: 'precio',
			teclado: 'decimal',
			mensajeError: 'Escribe un precio'
		});

		const etiqueta = document.getElementById('precio-etiqueta');
		expect(etiqueta?.getAttribute('for')).toBe('precio');
		expect(etiqueta?.getAttribute('aria-hidden')).toBe('true');
		const campo = page.getByLabelText('Precio');
		await expect.element(campo).toHaveAttribute('aria-labelledby', 'precio-etiqueta');
		const descripcion = campo.element().getAttribute('aria-describedby');
		expect(descripcion).toBe('precio-error');
		expect(document.getElementById(descripcion ?? '')?.textContent).toContain('Escribe un precio');
	});

	it('asocia el mensaje de error al campo', async () => {
		render(CampoNumerico, {
			etiqueta: 'Precio',
			identificador: 'precio',
			teclado: 'decimal',
			mensajeError: 'Escribe un precio'
		});

		const campo = page.getByLabelText('Precio');
		await expect.element(campo).toHaveAttribute('aria-invalid', 'true');
		const descripcion = await campo.element().getAttribute('aria-describedby');
		expect(descripcion).toBe('precio-error');
		expect(document.getElementById(descripcion ?? '')?.textContent).toContain('Escribe un precio');
	});

	it('asocia la ayuda al campo con aria-describedby y la oculta al lector directo', async () => {
		render(CampoNumerico, {
			etiqueta: 'Precio',
			identificador: 'precio',
			teclado: 'decimal',
			ayuda: 'Luz, gas, internet, alquiler.'
		});

		const campo = page.getByLabelText('Precio');
		expect(campo.element().getAttribute('aria-describedby')).toBe('precio-ayuda');
		const ayuda = document.getElementById('precio-ayuda');
		expect(ayuda?.textContent).toBe('Luz, gas, internet, alquiler.');
		expect(ayuda?.getAttribute('aria-hidden')).toBe('true');
	});

	it('junta la ayuda y el error en aria-describedby', async () => {
		render(CampoNumerico, {
			etiqueta: 'Precio',
			identificador: 'precio',
			teclado: 'decimal',
			ayuda: 'Luz, gas, internet, alquiler.',
			mensajeError: 'Escribe un precio'
		});

		const campo = page.getByLabelText('Precio');
		expect(campo.element().getAttribute('aria-describedby')).toBe('precio-ayuda precio-error');
	});
});
