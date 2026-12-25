import 'fake-indexeddb/auto';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { db } from '$lib/datos/db';
import Pagina from './+page.svelte';

const vistas: ReturnType<typeof render>[] = [];

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await db.decoraciones.clear();
});

describe('pantalla de decoraciones', () => {
	it('muestra la lista vacía con la gata cuando no hay decoraciones guardadas', async () => {
		const vista = render(Pagina);
		vistas.push(vista);

		await expect
			.element(page.getByText('No hay extras guardados.', { exact: true }))
			.toBeInTheDocument();
		const dibujo = vista.container.querySelector('svg.gata');
		expect(dibujo?.getAttribute('aria-hidden')).toBe('true');
	});
});
