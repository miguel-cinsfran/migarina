import '../../app.css';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import RenglonesDeFila from './RenglonesDeFila.svelte';

describe('RenglonesDeFila', () => {
	it('a 368 px el importe toca el borde derecho', () => {
		const vista = render(RenglonesDeFila, {
			texto: 'Galletas de chocolate',
			importe: { valor: '$660.00' }
		});
		vista.container.style.width = '368px';
		const importe = document.querySelector('.importe') as HTMLElement;
		const renglon = importe.parentElement as HTMLElement;
		expect(
			Math.abs(importe.getBoundingClientRect().right - renglon.getBoundingClientRect().right)
		).toBeLessThan(1);
	});

	it('a 220 px con un nombre largo y $1,234.50 no se superpone ni desborda', () => {
		const vista = render(RenglonesDeFila, {
			texto: 'María de la Rosa del Mercado del Barrio de San Miguel',
			importe: { valor: '$1,234.50' }
		});
		vista.container.style.width = '220px';
		const principal = document.querySelector('.principal') as HTMLElement;
		const importe = document.querySelector('.importe') as HTMLElement;
		const textos = document.querySelector('.textos') as HTMLElement;
		const rectPrincipal = principal.getBoundingClientRect();
		const rectImporte = importe.getBoundingClientRect();
		expect(rectImporte.top).toBeGreaterThanOrEqual(rectPrincipal.bottom - 1);
		expect(Math.abs(rectImporte.right - textos.getBoundingClientRect().right)).toBeLessThan(1);
		expect(textos.scrollWidth).toBeLessThanOrEqual(textos.clientWidth);
	});
});
