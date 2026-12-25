import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { M } from '$lib/mensajes/ui';
import PesoDeTaza from './PesoDeTaza.svelte';

const sinRegion = { rules: { region: { enabled: false } } };

describe('PesoDeTaza', () => {
	it('muestra el campo decimal con la ayuda sin violaciones de axe', async () => {
		render(PesoDeTaza, { identificador: 'peso-taza', nombre: 'Harina', valor: '120' });
		const campo = page.getByLabelText('Cuánto pesa una taza de Harina, en gramos');
		await expect.element(campo).toHaveValue('120');
		expect(document.getElementById('peso-taza')?.getAttribute('inputmode')).toBe('decimal');
		expect(document.getElementById('peso-taza')?.getAttribute('type')).toBe('text');
		await expect.element(page.getByText('Se guarda en el ingrediente.')).toBeInTheDocument();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('asocia el error de cantidad positiva', async () => {
		render(PesoDeTaza, {
			identificador: 'peso-taza',
			nombre: 'Harina',
			valor: '',
			mensajeError: M.comun.errorCantidadPositiva
		});
		await expect.element(page.getByText(M.comun.errorCantidadPositiva)).toBeInTheDocument();
		const campo = document.getElementById('peso-taza')!;
		expect(campo.getAttribute('aria-invalid')).toBe('true');
		expect(campo.getAttribute('aria-describedby')).toBe('peso-taza-ayuda peso-taza-error');
	});
});
