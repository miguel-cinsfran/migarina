import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import SelectorDeUnidad from './SelectorDeUnidad.svelte';

const sinRegion = { rules: { region: { enabled: false } } };

function opciones(): string[] {
	return [...document.querySelector('#unidad-prueba')!.querySelectorAll('option')].map(
		(opcion) => opcion.textContent ?? ''
	);
}

describe('SelectorDeUnidad', () => {
	it('muestra la etiqueta y las unidades de peso con cocina sin violaciones de axe', async () => {
		render(SelectorDeUnidad, { identificador: 'unidad-prueba', familia: 'peso', valor: 'g' });
		await expect.element(page.getByLabelText('Unidad')).toHaveValue('g');
		expect(opciones()).toEqual(['gramos', 'kilos', 'tazas', 'cucharadas', 'cucharaditas']);
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('respeta el uso de los ajustes y conserva la unidad guardada', async () => {
		render(SelectorDeUnidad, {
			identificador: 'unidad-prueba',
			familia: 'volumen',
			uso: 'gramos',
			unidadGuardada: 'taza',
			valor: 'taza'
		});
		expect(opciones()).toEqual(['mililitros', 'litros', 'tazas']);
		await expect.element(page.getByLabelText('Unidad')).toHaveValue('taza');
	});

	it('no quita la unidad guardada al elegir otra', async () => {
		render(SelectorDeUnidad, {
			identificador: 'unidad-prueba',
			familia: 'peso',
			uso: 'tazas',
			unidadGuardada: 'g',
			valor: 'g'
		});
		expect(opciones()).toEqual(['tazas', 'cucharadas', 'cucharaditas', 'gramos']);
		await page.getByLabelText('Unidad').selectOptions('taza');
		expect(opciones()).toEqual(['tazas', 'cucharadas', 'cucharaditas', 'gramos']);
		await expect.element(page.getByLabelText('Unidad')).toHaveValue('taza');
	});

	it('por unidad ofrece siempre las dos de hoy', async () => {
		render(SelectorDeUnidad, {
			identificador: 'unidad-prueba',
			familia: 'conteo',
			uso: 'ambas',
			valor: 'u'
		});
		expect(opciones()).toEqual(['unidades', 'docenas']);
	});
});
