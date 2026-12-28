import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { LineaConIngrediente } from '$lib/datos/consultas';
import LineasDeReceta from './LineasDeReceta.svelte';

const lineas: LineaConIngrediente[] = [
	{
		id: 'linea-harina',
		ingredienteId: 'harina',
		nombre: 'Harina',
		cantidad: 600,
		unidad: 'g',
		familia: 'peso'
	},
	{
		id: 'linea-faltante',
		ingredienteId: 'desaparecido',
		nombre: '',
		cantidad: 200,
		unidad: 'g',
		familia: 'peso'
	}
];

describe('LineasDeReceta con el importe a la derecha', () => {
	it('conserva el nombre accesible y muestra el ingrediente y la cantidad aparte', async () => {
		render(LineasDeReceta, {
			lineas,
			onQuitar: vi.fn(),
			onEnfocarAgregar: vi.fn()
		});
		const harina = page.getByRole('button', { name: 'Harina, 600 gramos' });
		const faltante = page.getByRole('button', {
			name: 'Ingrediente faltante, 200 gramos'
		});
		await expect.element(harina).toBeInTheDocument();
		await expect.element(faltante).toBeInTheDocument();
		expect(harina.element().querySelector('.principal')?.textContent).toBe('Harina');
		expect(harina.element().querySelector('.importe')?.textContent).toBe('600 gramos');
		expect(faltante.element().querySelector('.principal')?.textContent).toBe(
			'Ingrediente faltante'
		);
		expect(faltante.element().querySelector('.importe')?.textContent).toBe('200 gramos');
	});
});
