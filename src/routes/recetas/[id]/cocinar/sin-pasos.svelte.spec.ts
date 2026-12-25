import 'fake-indexeddb/auto';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarTemporizador } from '$lib/cocina/temporizador.svelte';
import { crearReceta } from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import Pagina from './+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' }, url: new URL('http://localhost/recetas/') }));
vi.mock('$app/state', () => ({ page: ruta }));
vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

afterEach(async () => {
	await Promise.all([db.recetas.clear(), db.lineasDeReceta.clear(), db.ingredientes.clear()]);
	limpiarTemporizador();
	localStorage.removeItem('cocina');
	localStorage.removeItem('cocina-temporizador');
	ruta.params.id = '';
});

describe('aviso de receta sin pasos', () => {
	it('nombra la fila Datos de la receta en un párrafo común', async () => {
		const id = await crearReceta(undefined, {
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		ruta.params.id = id;
		ruta.url = new URL(`http://localhost/recetas/${id}/cocinar`);
		const vista = render(Pagina);

		const aviso = page
			.getByRole('paragraph')
			.filter({ hasText: `Esta receta no tiene pasos. Se escriben en ${M.recetas.datosTitulo}.` });
		await expect.element(aviso).toBeInTheDocument();
		expect(aviso.element().textContent).toBe(
			`Esta receta no tiene pasos. Se escriben en ${M.recetas.datosTitulo}.`
		);
		expect(aviso.element().getAttribute('aria-live')).toBeNull();
		await vista.unmount();
	});
});
