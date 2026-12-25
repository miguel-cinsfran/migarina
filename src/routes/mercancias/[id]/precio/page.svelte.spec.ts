import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { goto } from '$app/navigation';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible, obtenerAvisoVisible } from '$lib/a11y/avisar.svelte';
import { prepararLlegada, resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import {
	crearMercancia,
	guardarAjustes,
	guardarPrecioDeMercancia,
	obtenerMercancia,
	registrarCompra
} from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import { consumirMarcaVolver } from '$lib/navegacion/transicion';
import Ficha from '../+page.svelte';
import Pagina from './+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' } }));
vi.mock('$app/state', () => ({ page: ruta }));
vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

const demora = vi.hoisted(() => ({ activa: false, resolver: null as (() => void) | null }));
vi.mock('$lib/datos/consultas', async (importOriginal) => {
	const original = await importOriginal<typeof import('$lib/datos/consultas')>();
	return {
		...original,
		obtenerMercancia: (base?: Parameters<typeof original.obtenerMercancia>[0], id?: string) => {
			if (!demora.activa) return original.obtenerMercancia(base, id!);
			return new Promise<Awaited<ReturnType<typeof original.obtenerMercancia>>>((resolver) => {
				demora.resolver = () => void original.obtenerMercancia(base, id!).then(resolver);
			});
		}
	};
});

const vistas: ReturnType<typeof render>[] = [];
const sinRegion = { rules: { region: { enabled: false } } };

function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
	return vista;
}

async function mercanciaConCompra(): Promise<string> {
	const id = await crearMercancia(undefined, 'Plato', null);
	await registrarCompra(undefined, id, 10, 1500, [{ concepto: 'Pasaje', montoCentavos: 2000 }]);
	return id;
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	document.querySelectorAll('main').forEach((nodo) => nodo.remove());
	await db.mercancias.clear();
	await db.compras.clear();
	await db.gastosDeCompra.clear();
	await guardarAjustes(db, { recargoPorciento: 50 });
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	prepararLlegada(null);
	vi.mocked(goto).mockClear();
	demora.activa = false;
	demora.resolver = null;
	ruta.params.id = '';
});

describe('pantalla Precio de Plato', () => {
	it('muestra la vuelta, el título, el costo de cada uno y las opciones', async () => {
		ruta.params.id = await mercanciaConCompra();
		montar();

		await expect.element(page.getByRole('button', { name: 'Volver a Plato' })).toBeInTheDocument();
		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Precio de Plato' }))
			.toBeInTheDocument();
		await expect.element(page.getByText('Cuesta $17.00 cada uno.')).toBeInTheDocument();
		await expect.element(page.getByRole('radio', { name: 'Con recargo' })).toBeChecked();
		await expect.element(page.getByRole('radio', { name: 'Precio fijo' })).toBeInTheDocument();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('sin compras no muestra el costo, guarda el fijo y vuelve con el foco en la fila', async () => {
		ruta.params.id = await crearMercancia(undefined, 'Plato', null);
		montar();
		expect(page.getByText(/Cuesta/).elements()).toHaveLength(0);

		await page.getByRole('radio', { name: 'Precio fijo' }).click();
		await expect.element(page.getByRole('textbox', { name: 'Precio de venta' })).toHaveValue('');
		await page.getByRole('textbox', { name: 'Precio de venta' }).fill('35.00');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();

		await esperar(() => expect(obtenerAvisoVisible()?.mensaje).toBe('Precio guardado: $35.00.'));
		expect(await obtenerMercancia(undefined, ruta.params.id)).toMatchObject({
			precioFijoCentavos: 3500
		});
		await esperar(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(`/mercancias/${ruta.params.id}`)
		);
		expect(consumirMarcaVolver()).toBe(true);

		prepararLlegada(`/mercancias/${ruta.params.id}/precio`);
		for (const vista of vistas.splice(0)) await vista.unmount();
		const main = document.createElement('main');
		document.body.append(main);
		vistas.push(render(Ficha, { target: main }));
		const botonFila = page.getByRole('button', { name: /Precio de venta/ });
		await expect.element(botonFila).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(botonFila.element()));
	});

	it('guarda el precio fijo y avisa la ganancia sobre el precio', async () => {
		ruta.params.id = await mercanciaConCompra();
		montar();
		await page.getByRole('radio', { name: 'Precio fijo' }).click();
		await expect
			.element(page.getByRole('textbox', { name: 'Precio de venta' }))
			.toHaveValue('25.50');
		await page.getByRole('textbox', { name: 'Precio de venta' }).fill('35.00');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();

		await esperar(() =>
			expect(obtenerAvisoVisible()?.mensaje).toBe(
				'Precio guardado: $35.00. Ganas $18.00, el 51 por ciento del precio.'
			)
		);
	});

	it('avisa cuánto se pierde si el precio fijo queda debajo del costo', async () => {
		ruta.params.id = await mercanciaConCompra();
		montar();
		await page.getByRole('radio', { name: 'Precio fijo' }).click();
		await page.getByRole('textbox', { name: 'Precio de venta' }).fill('15.00');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();

		await esperar(() =>
			expect(obtenerAvisoVisible()?.mensaje).toBe(
				'Precio guardado: $15.00. Pierdes $2.00 en cada venta.'
			)
		);
	});

	it('recupera el recargo propio al volver de precio fijo a recargo', async () => {
		ruta.params.id = await crearMercancia(undefined, 'Plato', 40);
		await registrarCompra(undefined, ruta.params.id, 10, 1500, [
			{ concepto: 'Pasaje', montoCentavos: 2000 }
		]);
		await guardarPrecioDeMercancia(undefined, ruta.params.id, {
			recargoPorciento: 40,
			precioFijoCentavos: 3500
		});
		montar();

		await expect.element(page.getByRole('radio', { name: 'Precio fijo' })).toBeChecked();
		await page.getByRole('radio', { name: 'Con recargo' }).click();
		await expect
			.element(page.getByRole('textbox', { name: 'Recargo propio, en por ciento, opcional' }))
			.toHaveValue('40');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();

		await esperar(() =>
			expect(obtenerAvisoVisible()?.mensaje).toBe(
				'Precio guardado: $24.00. Ganas $7.00, el 29 por ciento del precio.'
			)
		);
		const mercancia = await obtenerMercancia(undefined, ruta.params.id);
		expect(mercancia?.recargoPorciento).toBe(40);
		expect(mercancia).not.toHaveProperty('precioFijoCentavos');
	});

	it('dice en la ayuda el recargo general guardado en los ajustes', async () => {
		await guardarAjustes(db, { recargoPorciento: 40 });
		ruta.params.id = await mercanciaConCompra();
		montar();

		await expect
			.element(page.getByRole('textbox', { name: 'Recargo propio, en por ciento, opcional' }))
			.toBeInTheDocument();
		expect(document.getElementById('precio-recargo-ayuda')?.textContent).toBe(
			'Vacío usa el de Configuración: 40 por ciento.'
		);
	});

	it('dice que carga mientras llega la mercancía', async () => {
		ruta.params.id = await mercanciaConCompra();
		demora.activa = true;
		montar();

		await expect.element(page.getByText('Cargando mercancías.')).toBeInTheDocument();
		await esperar(() => expect(demora.resolver).toBeTypeOf('function'));
		demora.resolver?.();
		demora.activa = false;
		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Precio de Plato' }))
			.toBeInTheDocument();
	});

	it('muestra la vuelta, el título y el texto de no encontrada con el foco en el título', async () => {
		ruta.params.id = 'inexistente';
		montar();

		await expect
			.element(page.getByRole('button', { name: 'Volver a Mercancías' }))
			.toBeInTheDocument();
		const titulo = page.getByRole('heading', {
			level: 1,
			name: M.mercancias.noEncontradaTitulo
		});
		await expect.element(titulo).toBeInTheDocument();
		await expect.element(page.getByText(M.mercancias.noEncontradaTexto)).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
	});

	it('sin precio fijo usa el recargo de Configuración en la fila de la ficha', async () => {
		ruta.params.id = await mercanciaConCompra();
		for (const vista of vistas.splice(0)) await vista.unmount();
		vistas.push(render(Ficha));
		await expect
			.element(
				page.getByRole('button', {
					name: M.ajustes.nombreDeFila(
						M.comun.etiquetaPrecioDeVenta,
						M.comun.valorFilaConRecargo(null)
					)
				})
			)
			.toBeInTheDocument();
	});
});
