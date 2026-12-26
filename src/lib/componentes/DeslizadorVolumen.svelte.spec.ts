import '../../app.css';
import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import DeslizadorVolumen from './DeslizadorVolumen.svelte';

function propiedades(valor = 0.7) {
	return {
		nombre: 'Volumen de Miga',
		valor,
		alSoltar: vi.fn()
	};
}

describe('DeslizadorVolumen', () => {
	it('muestra nombre y valor ocultos al lector y nombra el deslizador', async () => {
		render(DeslizadorVolumen, propiedades());

		const deslizador = page.getByRole('slider', { name: 'Volumen de Miga', exact: true });
		await expect.element(deslizador).toBeInTheDocument();
		expect(document.querySelector('.encabezado')?.getAttribute('aria-hidden')).toBe('true');
		expect(document.querySelector('.nombre')?.textContent).toBe('Volumen de Miga');
		expect(document.querySelector('.valor')?.textContent).toBe('70 %');
		expect(deslizador.element().getAttribute('min')).toBe('0');
		expect(deslizador.element().getAttribute('max')).toBe('100');
		expect(deslizador.element().getAttribute('step')).toBe('10');
		expect(deslizador.element().getAttribute('aria-valuetext')).toBe('70 %');
	});

	it('dice el valor en por ciento y solo llama a alSoltar al soltar', async () => {
		const props = propiedades();
		render(DeslizadorVolumen, props);

		const entrada = document.querySelector('input[type="range"]') as HTMLInputElement;
		entrada.value = '30';
		entrada.dispatchEvent(new Event('input', { bubbles: true }));
		await expect.element(page.getByText('30 %')).toBeInTheDocument();
		expect(entrada.getAttribute('aria-valuetext')).toBe('30 %');
		expect(props.alSoltar).not.toHaveBeenCalled();

		entrada.dispatchEvent(new Event('change', { bubbles: true }));
		expect(props.alSoltar).toHaveBeenCalledExactlyOnceWith(0.3);
	});

	it('no crea ninguna región y el deslizador mide al menos 44 píxeles de alto', async () => {
		render(DeslizadorVolumen, propiedades());

		expect(page.getByRole('region').elements()).toEqual([]);
		const entrada = document.querySelector('input[type="range"]') as HTMLElement;
		expect(entrada.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
	});

	it('con paso 5 un 0.15 se ve y se dice 15 %', async () => {
		render(DeslizadorVolumen, { ...propiedades(0.15), paso: 5 });

		const deslizador = page.getByRole('slider', { name: 'Volumen de Miga', exact: true });
		expect(document.querySelector('.valor')?.textContent).toBe('15 %');
		expect(deslizador.element().getAttribute('step')).toBe('5');
		expect(deslizador.element().getAttribute('aria-valuetext')).toBe('15 %');
	});

	it('llama a alMover en cada movimiento con el valor de 0 a 1', async () => {
		const alMover = vi.fn();
		const props = { ...propiedades(0.15), paso: 5, alMover };
		render(DeslizadorVolumen, props);
		const entrada = document.querySelector('input[type="range"]') as HTMLInputElement;

		entrada.value = '25';
		entrada.dispatchEvent(new Event('input', { bubbles: true }));
		entrada.value = '40';
		entrada.dispatchEvent(new Event('input', { bubbles: true }));

		expect(alMover.mock.calls).toEqual([[0.25], [0.4]]);
		expect(props.alSoltar).not.toHaveBeenCalled();
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(DeslizadorVolumen, propiedades());

		expect((await axe.run(document.querySelector('.ajuste') as HTMLElement)).violations).toEqual(
			[]
		);
	});
});
