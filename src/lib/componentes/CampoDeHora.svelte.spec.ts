import '../../app.css';
import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import CampoDeHora from './CampoDeHora.svelte';

function montar(valor = '09:00', alCambiar = vi.fn()) {
	const vista = render(CampoDeHora, {
		etiqueta: 'Hora de los avisos de entregas',
		identificador: 'hora-entregas',
		valor,
		alCambiar
	});
	return { vista, alCambiar };
}

describe('CampoDeHora', () => {
	it('nombra el campo una sola vez y lo deja como entrada de hora', async () => {
		montar();

		const etiqueta = document.getElementById('hora-entregas-etiqueta');
		const campo = page.getByLabelText('Hora de los avisos de entregas', { exact: true });
		expect(etiqueta?.getAttribute('for')).toBe('hora-entregas');
		expect(etiqueta?.getAttribute('aria-hidden')).toBe('true');
		await expect.element(campo).toHaveAttribute('type', 'time');
		await expect.element(campo).toHaveAttribute('aria-labelledby', 'hora-entregas-etiqueta');
		expect((campo.element() as HTMLInputElement).value).toBe('09:00');
	});

	it('avisa en onchange solo con una hora válida y revierte si queda vacío', () => {
		const { alCambiar } = montar('09:00');
		const entrada = document.querySelector('input[type="time"]') as HTMLInputElement;

		entrada.value = '18:30';
		entrada.dispatchEvent(new Event('change', { bubbles: true }));
		expect(alCambiar).toHaveBeenCalledExactlyOnceWith('18:30');

		entrada.value = '';
		entrada.dispatchEvent(new Event('change', { bubbles: true }));
		expect(alCambiar).toHaveBeenCalledOnce();
		expect(entrada.value).toBe('09:00');
	});

	it('mide al menos 44 píxeles y no tiene violaciones de accesibilidad', async () => {
		const { vista } = montar();
		const entrada = document.querySelector('input[type="time"]') as HTMLElement;
		expect(entrada.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
		expect((await axe.run(vista.container)).violations).toEqual([]);
	});
});
