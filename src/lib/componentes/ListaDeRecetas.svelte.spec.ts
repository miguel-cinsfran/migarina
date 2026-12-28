import 'fake-indexeddb/auto';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { goto } from '$app/navigation';
import {
	agregarLinea,
	crearIngrediente,
	crearReceta,
	listarRecetasConPrecio,
	type RecetaConPrecio
} from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import type { Moneda } from '$lib/dominio/tipos';
import { M } from '$lib/mensajes/ui';
import ListaDeRecetas from './ListaDeRecetas.svelte';

vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

beforeEach(async () => {
	for (const tabla of db.tables) {
		if (tabla.name !== 'ajustes') await tabla.clear();
	}
});

afterEach(() => {
	vi.clearAllMocks();
});

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };

const recetas: RecetaConPrecio[] = [
	{
		id: 'galletas',
		nombre: 'Galletas de mantequilla',
		piezas: 36,
		recargoPorciento: 80,
		preparacion: '',
		creadoEn: 1,
		precioPiezaCentavos: null,
		gananciaPiezaCc: null
	},
	{
		id: 'tarta',
		nombre: 'Tarta de manzana',
		piezas: 8,
		recargoPorciento: null,
		preparacion: '',
		creadoEn: 2,
		precioPiezaCentavos: null,
		gananciaPiezaCc: null
	}
];

describe('ListaDeRecetas', () => {
	it('cada fila es un botón con la ficha como nombre', async () => {
		render(ListaDeRecetas, { recetas });
		expect((await page.getByRole('listitem').all()).length).toBe(2);
		await expect
			.element(
				page.getByRole('button', {
					name: 'Galletas de mantequilla, 36 piezas por tanda'
				})
			)
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: 'Tarta de manzana, 8 piezas por tanda' }))
			.toBeInTheDocument();
	});

	it('la fila ya no ofrece Ver ni Editar por separado', async () => {
		render(ListaDeRecetas, { recetas });
		expect(page.getByRole('link').elements()).toHaveLength(0);
		await expect.element(page.getByText('Ver', { exact: true })).not.toBeInTheDocument();
		await expect.element(page.getByText('Editar', { exact: true })).not.toBeInTheDocument();
	});

	it('muestra el nombre y el detalle sin nombrar el recargo', async () => {
		render(ListaDeRecetas, { recetas });
		await expect
			.element(page.getByText('Galletas de mantequilla', { exact: true }))
			.toBeInTheDocument();
		await expect.element(page.getByText('Rinde 36 piezas.', { exact: true })).toBeInTheDocument();
		await expect.element(page.getByText('Tarta de manzana', { exact: true })).toBeInTheDocument();
		await expect.element(page.getByText('Rinde 8 piezas.', { exact: true })).toBeInTheDocument();
		expect(document.body.textContent).not.toContain('recargo');
	});

	it('explica cómo agregar la primera receta cuando está vacía', async () => {
		render(ListaDeRecetas, { recetas: [] });
		await expect.element(page.getByText(M.recetas.listaVacia)).toBeInTheDocument();
		await expect
			.element(page.getByRole('region', { name: 'Recetas guardadas' }))
			.toBeInTheDocument();
		expect(document.querySelector('svg.gata')).toBeNull();
	});

	it('la fila lleva a la ficha de la receta', async () => {
		render(ListaDeRecetas, { recetas });
		await page
			.getByRole('button', {
				name: 'Galletas de mantequilla, 36 piezas por tanda'
			})
			.click();
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/recetas/galletas');
	});

	it('muestra un dibujo a la izquierda de cada fila sin cambiar el nombre accesible', async () => {
		render(ListaDeRecetas, {
			recetas: [
				...recetas,
				{
					id: 'elegida',
					nombre: 'Galletas de chocolate',
					piezas: 12,
					recargoPorciento: null,
					preparacion: '',
					dibujo: 'camaron',
					creadoEn: 3,
					precioPiezaCentavos: null,
					gananciaPiezaCc: null
				}
			]
		});
		const filas = (await page.getByRole('button').all()).map((fila) => fila.element());
		expect(filas.map((fila) => fila.querySelector('svg')?.getAttribute('data-gesto'))).toEqual([
			'galleta',
			'pastel',
			'camaron'
		]);
		for (const fila of filas) {
			expect(fila.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
			expect(fila.hasAttribute('data-con-icono')).toBe(true);
		}
		await expect
			.element(page.getByRole('button', { name: 'Galletas de chocolate, 12 piezas por tanda' }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: 'Galletas de mantequilla, 36 piezas por tanda' }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: 'Tarta de manzana, 8 piezas por tanda' }))
			.toBeInTheDocument();
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(ListaDeRecetas, { recetas });
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('muestra el precio y la ganancia por pieza y nombra la fila con la frase completa', async () => {
		const harina = await crearIngrediente(undefined, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const galletas = await crearReceta(undefined, {
			nombre: 'Galletas de chocolate',
			piezas: 10,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(undefined, galletas, harina, 100, 'g');
		await crearReceta(undefined, {
			nombre: 'Tarta de manzana',
			piezas: 8,
			recargoPorciento: null,
			preparacion: ''
		});

		render(ListaDeRecetas, { recetas: await listarRecetasConPrecio(), moneda });
		const detalleLargo = 'Ganas $2.50, el 33 por ciento del precio. Rinde 10 piezas por tanda.';
		const detalleVisible = 'Ganas $2.50. Rinde 10 piezas.';
		await expect.element(page.getByText('$7.50', { exact: true })).toBeInTheDocument();
		await expect.element(page.getByText(detalleVisible, { exact: true })).toBeInTheDocument();
		expect(document.body.textContent).not.toContain('por ciento');
		await expect
			.element(
				page.getByRole('button', {
					name: M.recetas.fichaConPrecio('Galletas de chocolate', '$7.50', detalleLargo)
				})
			)
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: 'Tarta de manzana, 8 piezas por tanda' }))
			.toBeInTheDocument();
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('muestra el precio fijo de una receta sin ingredientes sin ganancia', async () => {
		await crearReceta(undefined, {
			nombre: 'Galletas fijas',
			piezas: 12,
			recargoPorciento: null,
			precioFijoCentavos: 3500,
			preparacion: ''
		});
		render(ListaDeRecetas, { recetas: await listarRecetasConPrecio(), moneda });
		const detalleLargo = 'Rinde 12 piezas por tanda.';
		await expect.element(page.getByText('$35.00', { exact: true })).toBeInTheDocument();
		await expect.element(page.getByText('Rinde 12 piezas.', { exact: true })).toBeInTheDocument();
		await expect
			.element(
				page.getByRole('button', {
					name: M.recetas.fichaConPrecio('Galletas fijas', '$35.00', detalleLargo)
				})
			)
			.toBeInTheDocument();
		expect(document.body.textContent).not.toContain('Ganas');
		expect(document.body.textContent).not.toContain('Esta receta no tiene ingredientes');
	});

	it('una receta que solo se usa dentro de otras dice el costo de la tanda y su rinde', async () => {
		const azucar = await crearIngrediente(undefined, {
			nombre: 'Azúcar',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 18000
		});
		const betun = await crearReceta(undefined, {
			nombre: 'Betún',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 1200, unidad: 'g' },
			soloDentro: true
		});
		await agregarLinea(undefined, betun, azucar, 1000, 'g');

		render(ListaDeRecetas, { recetas: await listarRecetasConPrecio(), moneda });
		await expect
			.element(
				page.getByRole('button', {
					name: 'Betún: la tanda cuesta $180.00, rinde 1.2 kilos.'
				})
			)
			.toBeInTheDocument();
		expect(document.querySelector('.importe')?.textContent).toBe('$180.00');
		expect(document.querySelector('.nota')?.textContent).toBe('la tanda');
		expect(document.querySelector('.detalle')?.textContent).toBe('Rinde 1.2 kilos.');
		expect(document.body.textContent).not.toContain('piezas');
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('una receta de adentro con costo incompleto lo dice sin nombrar piezas', async () => {
		await crearReceta(undefined, {
			nombre: 'Betún',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 1200, unidad: 'g' },
			soloDentro: true
		});

		render(ListaDeRecetas, { recetas: await listarRecetasConPrecio(), moneda });
		await expect
			.element(
				page.getByRole('button', {
					name: 'Betún: costo incompleto, rinde 1.2 kilos.'
				})
			)
			.toBeInTheDocument();
	});
});
