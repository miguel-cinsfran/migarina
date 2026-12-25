import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import AvisoDeBorrador from './AvisoDeBorrador.svelte';

const sinRegion = { rules: { region: { enabled: false } } };

describe('AvisoDeBorrador', () => {
	it('muestra el aviso y el botón sin región de lectura automática', async () => {
		const empezarDeCero = vi.fn();
		render(AvisoDeBorrador, { onEmpezarDeCero: empezarDeCero });

		await expect
			.element(page.getByText('Se recuperó lo que quedó sin guardar.'))
			.toBeInTheDocument();
		await expect.element(page.getByRole('button', { name: 'Empezar de cero' })).toBeInTheDocument();
		expect(document.querySelector('[aria-live]')).toBeNull();

		await page.getByRole('button', { name: 'Empezar de cero' }).click();
		expect(empezarDeCero).toHaveBeenCalledTimes(1);
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
