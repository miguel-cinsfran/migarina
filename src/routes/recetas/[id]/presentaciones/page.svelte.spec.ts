import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible, obtenerAvisoVisible } from '$lib/a11y/avisar.svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import {
	agregarLinea,
	agregarPresentacion,
	crearIngrediente,
	crearReceta,
	obtenerReceta
} from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import Pagina from './+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' } }));
vi.mock('$app/state', () => ({ page: ruta }));

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];
const renglonDocena = 'Docena, 12 piezas, $380.00. Ganas $143.95, el 38 por ciento del precio.';

function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
	return vista;
}

async function sembrarReceta(): Promise<string> {
	const harina = await crearIngrediente(undefined, {
		nombre: 'Harina',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 23605
	});
	const id = await crearReceta(undefined, {
		nombre: 'Galletas',
		piezas: 12,
		recargoPorciento: null,
		preparacion: ''
	});
	await agregarLinea(undefined, id, harina, 1000, 'g');
	return id;
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await Promise.all([db.recetas.clear(), db.lineasDeReceta.clear(), db.ingredientes.clear()]);
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	ruta.params.id = '';
});

describe('presentaciones de una receta', () => {
	it('muestra el título, el botón Volver y el estado vacío, con el foco en el h1', async () => {
		const id = await sembrarReceta();
		ruta.params.id = id;
		montar();

		const titulo = page.getByRole('heading', { level: 1, name: 'Presentaciones de Galletas' });
		await expect.element(titulo).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
		await expect
			.element(page.getByRole('button', { name: 'Volver a Galletas' }))
			.toBeInTheDocument();
		await expect
			.element(page.getByText('Esta receta no tiene presentaciones.'))
			.toBeInTheDocument();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('agrega una presentación, la guarda y muestra su ganancia', async () => {
		const id = await sembrarReceta();
		ruta.params.id = id;
		montar();

		await page.getByRole('textbox', { name: 'Nombre' }).fill('Docena');
		await page.getByLabelText('Piezas').fill('12');
		await page.getByLabelText('Precio').fill('380');
		await page.getByRole('button', { name: M.presentaciones.botonAgregar }).click();

		await esperar(async () =>
			expect((await obtenerReceta(undefined, id))?.presentaciones).toHaveLength(1)
		);
		await expect.element(page.getByRole('button', { name: renglonDocena })).toBeInTheDocument();
		expect(obtenerAvisoVisible()?.mensaje).toBe(M.presentaciones.anuncioAgregada('Docena'));
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('sin ingredientes muestra el precio sin ganancia', async () => {
		const id = await crearReceta(undefined, {
			nombre: 'Galletas sin ingredientes',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarPresentacion(undefined, id, 'Docena', 12, 38000);
		ruta.params.id = id;
		montar();

		await expect
			.element(page.getByRole('button', { name: 'Docena, 12 piezas, $380.00.' }))
			.toBeInTheDocument();
		expect(document.body.textContent).not.toContain('Ganas');
	});

	it('corrige y quita una presentación con confirmación', async () => {
		const id = await sembrarReceta();
		ruta.params.id = id;
		montar();

		await page.getByRole('textbox', { name: 'Nombre' }).fill('Docena');
		await page.getByLabelText('Piezas').fill('12');
		await page.getByLabelText('Precio').fill('380');
		await page.getByRole('button', { name: M.presentaciones.botonAgregar }).click();
		await expect.element(page.getByRole('button', { name: renglonDocena })).toBeInTheDocument();

		await page.getByRole('button', { name: renglonDocena }).click();
		await page.getByRole('textbox', { name: 'Precio' }).first().fill('400');
		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();
		await esperar(async () =>
			expect((await obtenerReceta(undefined, id))?.presentaciones?.[0].precioCentavos).toBe(40000)
		);
		await esperar(() =>
			expect(obtenerAvisoVisible()?.mensaje).toBe(M.presentaciones.anuncioCambiada('Docena'))
		);

		await page.getByRole('button', { name: /Docena, 12 piezas, \$400\.00/ }).click();
		await page.getByRole('button', { name: M.presentaciones.quitarDe('Docena') }).click();
		await expect
			.element(page.getByText(M.presentaciones.preguntaQuitar('Docena')))
			.toBeInTheDocument();
		await page.getByRole('button', { name: M.comun.botonSiEliminar }).click();
		await esperar(async () =>
			expect((await obtenerReceta(undefined, id))?.presentaciones).toEqual([])
		);
		await expect
			.element(page.getByText('Esta receta no tiene presentaciones.'))
			.toBeInTheDocument();
	});
});
