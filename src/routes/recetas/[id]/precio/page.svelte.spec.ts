import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { goto } from '$app/navigation';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible, obtenerAvisoVisible } from '$lib/a11y/avisar.svelte';
import { prepararLlegada, resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import {
	agregarLinea,
	crearIngrediente,
	crearReceta,
	guardarAjustes,
	guardarPrecioDeReceta,
	obtenerReceta
} from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { esperar } from '$lib/pruebas/esperar';
import { consumirMarcaVolver } from '$lib/navegacion/transicion';
import Ficha from '../+page.svelte';
import Pagina from './+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' } }));
vi.mock('$app/state', () => ({ page: ruta }));
vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

const vistas: ReturnType<typeof render>[] = [];
const sinRegion = { rules: { region: { enabled: false } } };

function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
	return vista;
}

async function recetaConCosto(): Promise<string> {
	const harina = await crearIngrediente(undefined, {
		nombre: 'Harina',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 50000
	});
	const mantequilla = await crearIngrediente(undefined, {
		nombre: 'Mantequilla',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 100000
	});
	const huevos = await crearIngrediente(undefined, {
		nombre: 'Huevos',
		familia: 'conteo',
		cantidadBase: 12,
		precioCentavos: 60000
	});
	const id = await crearReceta(undefined, {
		nombre: 'Galletas',
		piezas: 36,
		recargoPorciento: null,
		preparacion: ''
	});
	await agregarLinea(undefined, id, mantequilla, 400, 'g');
	await agregarLinea(undefined, id, harina, 600, 'g');
	await agregarLinea(undefined, id, huevos, 3, 'u');
	return id;
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	document.querySelectorAll('main').forEach((nodo) => nodo.remove());
	for (const tabla of db.tables) {
		if (tabla.name !== 'ajustes') await tabla.clear();
	}
	await guardarAjustes(db, { recargoPorciento: 50 });
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	prepararLlegada(null);
	vi.mocked(goto).mockClear();
	ruta.params.id = '';
});

describe('pantalla Precio de Galletas', () => {
	it('muestra la vuelta, el título, el costo por pieza y las opciones', async () => {
		ruta.params.id = await recetaConCosto();
		montar();

		await expect
			.element(page.getByRole('button', { name: 'Volver a Galletas' }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Precio de Galletas' }))
			.toBeInTheDocument();
		await expect.element(page.getByText('Cuesta $23.61 cada pieza.')).toBeInTheDocument();
		await expect.element(page.getByText('Cómo se pone el precio')).toBeInTheDocument();
		await expect.element(page.getByRole('radio', { name: 'Con recargo' })).toBeChecked();
		await expect.element(page.getByRole('radio', { name: 'Precio fijo' })).toBeInTheDocument();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('no muestra el párrafo de costo cuando la receta no tiene ingredientes', async () => {
		ruta.params.id = await crearReceta(undefined, {
			nombre: 'Galletas vacías',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		montar();

		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Precio de Galletas vacías' }))
			.toBeInTheDocument();
		expect(page.getByText(/Cuesta/).elements()).toHaveLength(0);
	});

	it('guarda el precio fijo, avisa la ganancia y vuelve con el foco en la fila', async () => {
		ruta.params.id = await recetaConCosto();
		montar();
		await expect.element(page.getByText('Cuesta $23.61 cada pieza.')).toBeInTheDocument();

		await page.getByRole('radio', { name: 'Precio fijo' }).click();
		await expect
			.element(page.getByRole('textbox', { name: 'Precio de venta' }))
			.toHaveValue('35.50');
		await page.getByRole('textbox', { name: 'Precio de venta' }).fill('35.00');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();

		await esperar(() =>
			expect(obtenerAvisoVisible()?.mensaje).toBe(
				'Precio guardado: $35.00. Ganas $11.39, el 33 por ciento del precio.'
			)
		);
		expect(await obtenerReceta(undefined, ruta.params.id)).toMatchObject({
			precioFijoCentavos: 3500
		});
		await esperar(() => expect(vi.mocked(goto)).toHaveBeenCalledWith(`/recetas/${ruta.params.id}`));
		expect(consumirMarcaVolver()).toBe(true);

		prepararLlegada(`/recetas/${ruta.params.id}/precio`);
		for (const vista of vistas.splice(0)) await vista.unmount();
		const main = document.createElement('main');
		document.body.append(main);
		vistas.push(render(Ficha, { target: main }));
		const botonFila = page.getByRole('button', { name: /Precio de venta/ });
		await expect.element(botonFila).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(botonFila.element()));
	});

	it('avisa cuánto se pierde cuando el precio fijo queda debajo del costo', async () => {
		ruta.params.id = await recetaConCosto();
		montar();
		await page.getByRole('radio', { name: 'Precio fijo' }).click();
		await page.getByRole('textbox', { name: 'Precio de venta' }).fill('20.00');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();

		await esperar(() =>
			expect(obtenerAvisoVisible()?.mensaje).toBe(
				'Precio guardado: $20.00. Pierdes $3.61 en cada venta.'
			)
		);
	});

	it('recupera el recargo propio al volver de precio fijo a recargo', async () => {
		ruta.params.id = await recetaConCosto();
		await guardarPrecioDeReceta(undefined, ruta.params.id, {
			recargoPorciento: 60,
			precioFijoCentavos: 3500
		});
		montar();
		await expect.element(page.getByRole('radio', { name: 'Precio fijo' })).toBeChecked();
		await page.getByRole('radio', { name: 'Con recargo' }).click();
		await expect
			.element(page.getByRole('textbox', { name: 'Recargo propio, en por ciento, opcional' }))
			.toHaveValue('60');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();

		await esperar(() =>
			expect(obtenerAvisoVisible()?.mensaje).toBe(
				'Precio guardado: $38.00. Ganas $14.39, el 38 por ciento del precio.'
			)
		);
		const receta = await obtenerReceta(undefined, ruta.params.id);
		expect(receta?.recargoPorciento).toBe(60);
		expect(receta).not.toHaveProperty('precioFijoCentavos');
	});

	it('dice en la ayuda el recargo general guardado en los ajustes', async () => {
		await guardarAjustes(db, { recargoPorciento: 40 });
		ruta.params.id = await recetaConCosto();
		montar();

		await expect
			.element(page.getByRole('textbox', { name: 'Recargo propio, en por ciento, opcional' }))
			.toBeInTheDocument();
		expect(document.getElementById('precio-recargo-ayuda')?.textContent).toBe(
			'Vacío usa el de Configuración: 40 por ciento.'
		);
	});

	it('dice solo Precio guardado con recargo y sin costo', async () => {
		ruta.params.id = await crearReceta(undefined, {
			nombre: 'Galletas vacías',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		montar();
		await page.getByRole('button', { name: 'Guardar cambios' }).click();

		await esperar(() => expect(obtenerAvisoVisible()?.mensaje).toBe('Precio guardado.'));
	});

	it('conserva el recargo propio al guardar precio fijo con el campo de recargo vacío', async () => {
		ruta.params.id = await recetaConCosto();
		await guardarPrecioDeReceta(undefined, ruta.params.id, {
			recargoPorciento: 60,
			precioFijoCentavos: 3500
		});
		montar();
		await page.getByRole('radio', { name: 'Con recargo' }).click();
		await page.getByRole('textbox', { name: 'Recargo propio, en por ciento, opcional' }).fill('');
		await page.getByRole('radio', { name: 'Precio fijo' }).click();
		await page.getByRole('button', { name: 'Guardar cambios' }).click();

		await esperar(() => expect(vi.mocked(goto)).toHaveBeenCalledTimes(1));
		expect(await obtenerReceta(undefined, ruta.params.id)).toMatchObject({
			recargoPorciento: 60,
			precioFijoCentavos: 3500
		});
	});

	it('guarda el precio fijo sin ganancia cuando la receta no tiene ingredientes', async () => {
		ruta.params.id = await crearReceta(undefined, {
			nombre: 'Galletas vacías',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		montar();
		await page.getByRole('radio', { name: 'Precio fijo' }).click();
		await page.getByRole('textbox', { name: 'Precio de venta' }).fill('35.00');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();

		await esperar(() => expect(obtenerAvisoVisible()?.mensaje).toBe('Precio guardado: $35.00.'));
		expect(await obtenerReceta(undefined, ruta.params.id)).toMatchObject({
			precioFijoCentavos: 3500
		});
	});
});
