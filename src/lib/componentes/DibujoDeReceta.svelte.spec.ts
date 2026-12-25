import '../../app.css';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { DIBUJOS } from '$lib/dominio/dibujos';
import DibujoDeReceta from './DibujoDeReceta.svelte';

describe('DibujoDeReceta', () => {
	it.each(DIBUJOS)('dibuja %s sin nombre accesible y a 1.75em', (dibujo) => {
		const vista = render(DibujoDeReceta, { dibujo });
		const svg = vista.container.querySelector('svg');

		expect(svg?.getAttribute('data-gesto')).toBe(dibujo);
		expect(svg?.getAttribute('aria-hidden')).toBe('true');
		expect(svg?.getAttribute('width')).toBe('1.75em');
		expect(svg?.getAttribute('height')).toBe('1.75em');
		expect(svg?.getAttribute('viewBox')).toBe('0 0 256 256');
		expect(vista.container.textContent).toBe('');
	});
});
