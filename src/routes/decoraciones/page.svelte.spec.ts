import 'fake-indexeddb/auto';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { crearDecoracion } from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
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
		await expect.element(page.getByText(M.decoraciones.descripcion)).toBeInTheDocument();
		const dibujo = vista.container.querySelector('svg.gata');
		expect(dibujo?.getAttribute('aria-hidden')).toBe('true');
	});

	it('muestra el importe a la derecha de la fila y quita la descripción con la lista cargada', async () => {
		await crearDecoracion(undefined, { nombre: 'Crema', precioCentavos: 3500 });
		const vista = render(Pagina);
		vistas.push(vista);

		const fila = page.getByRole('button', {
			name: M.decoraciones.ficha('Crema', '$35.00')
		});
		await expect.element(fila).toBeInTheDocument();
		expect(fila.element().querySelector('.principal')?.textContent).toBe('Crema');
		expect(fila.element().querySelector('.importe')?.textContent).toBe('$35.00');
		expect(fila.element().querySelector('.nota')?.textContent).toBe('por pieza');
		expect(page.getByText(M.decoraciones.detallePrecio('$35.00')).elements()).toEqual([]);
		expect(page.getByText(M.decoraciones.descripcion).elements()).toEqual([]);
	});
});
