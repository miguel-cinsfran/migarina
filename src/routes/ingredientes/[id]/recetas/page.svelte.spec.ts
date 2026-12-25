import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { prepararLlegada, resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import {
	agregarLinea,
	crearIngrediente,
	crearReceta,
	recetasConCantidadDeIngrediente
} from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import Pagina from './+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' } }));
vi.mock('$app/state', () => ({ page: ruta }));

const demora = vi.hoisted(() => ({ activa: false, resolver: null as (() => void) | null }));
vi.mock('$lib/datos/consultas', async (importOriginal) => {
	const original = await importOriginal<typeof import('$lib/datos/consultas')>();
	return {
		...original,
		recetasConCantidadDeIngrediente: (
			base?: Parameters<typeof original.recetasConCantidadDeIngrediente>[0],
			ingredienteId?: string
		) => {
			if (!demora.activa) return original.recetasConCantidadDeIngrediente(base, ingredienteId!);
			return new Promise<Awaited<ReturnType<typeof original.recetasConCantidadDeIngrediente>>>(
				(resolver) => {
					demora.resolver = () =>
						void original.recetasConCantidadDeIngrediente(base, ingredienteId!).then(resolver);
				}
			);
		}
	};
});

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];

function montar() {
	vistas.push(render(Pagina));
}

async function sembrar(): Promise<string> {
	const id = await crearIngrediente(undefined, {
		nombre: 'Harina',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 5000
	});
	const galletas = await crearReceta(undefined, {
		nombre: 'Galletas',
		piezas: 12,
		recargoPorciento: null,
		preparacion: ''
	});
	const tarta = await crearReceta(undefined, {
		nombre: 'Tarta',
		piezas: 8,
		recargoPorciento: null,
		preparacion: ''
	});
	await agregarLinea(undefined, galletas, id, 600, 'g');
	await agregarLinea(undefined, tarta, id, 1, 'kg');
	return id;
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await Promise.all([
		db.ingredientes.clear(),
		db.cambiosDePrecio.clear(),
		db.recetas.clear(),
		db.lineasDeReceta.clear()
	]);
	resetearSupresionAnuncioDeRuta();
	prepararLlegada(null);
	demora.activa = false;
	demora.resolver = null;
	ruta.params.id = '';
});

describe('recetas que llevan un ingrediente', () => {
	it('muestra el h1, el nombre de cada receta y cuánto lleva, y cada fila abre la receta', async () => {
		const id = await sembrar();
		ruta.params.id = id;
		montar();

		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Recetas con Harina' }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: M.comun.volverA('Harina') }))
			.toBeInTheDocument();
		const galletas = page.getByRole('button', { name: 'Galletas, 600 gramos' });
		const tarta = page.getByRole('button', { name: 'Tarta, 1 kilo' });
		await expect.element(galletas).toBeInTheDocument();
		await expect.element(tarta).toBeInTheDocument();
		expect(galletas.element().getAttribute('data-abre')).toMatch(/^\/recetas\//);
		expect(tarta.element().getAttribute('data-abre')).toMatch(/^\/recetas\//);
	});

	it('avisa cuando ninguna receta lleva el ingrediente', async () => {
		ruta.params.id = await crearIngrediente(undefined, {
			nombre: 'Harina sola',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 5000
		});
		montar();

		await expect.element(page.getByText('Ninguna receta lleva Harina sola.')).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(document.querySelector('h1')));
	});

	it('dice que está cargando y no que no hay recetas mientras llegan los datos', async () => {
		const id = await sembrar();
		demora.activa = true;
		ruta.params.id = id;
		montar();

		await expect.element(page.getByText(M.recetas.cargando)).toBeInTheDocument();
		expect(page.getByText('Ninguna receta lleva Harina.').elements()).toEqual([]);
		await esperar(() => expect(demora.resolver).toBeTypeOf('function'));
		demora.resolver?.();
		demora.activa = false;
		await expect
			.element(page.getByRole('button', { name: 'Galletas, 600 gramos' }))
			.toBeInTheDocument();
	});

	it('sin nombre no dibuja h1 y al llegar lo dibuja con el nombre y el foco', async () => {
		const id = await sembrar();
		demora.activa = true;
		ruta.params.id = id;
		montar();

		await expect.element(page.getByText(M.recetas.cargando)).toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: M.comun.volverA('Ingrediente') }))
			.toBeInTheDocument();
		expect(page.getByRole('heading').elements()).toEqual([]);
		await esperar(() => expect(demora.resolver).toBeTypeOf('function'));
		demora.resolver?.();
		demora.activa = false;

		const titulo = page.getByRole('heading', { level: 1, name: 'Recetas con Harina' });
		await expect.element(titulo).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
	});

	it('pone el foco una sola vez cuando ya están el nombre y las filas, en la fila de llegada', async () => {
		const id = await sembrar();
		const recetas = await recetasConCantidadDeIngrediente(undefined, id);
		prepararLlegada(`/recetas/${recetas[0].recetaId}`);
		ruta.params.id = id;
		const main = document.createElement('main');
		document.body.append(main);
		vistas.push(render(Pagina, { target: main }));

		const fila = page.getByRole('button', { name: 'Galletas, 600 gramos' });
		await expect.element(fila).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(fila.element()));
	});

	it('muestra el texto de no encontrado cuando el ingrediente no existe', async () => {
		ruta.params.id = 'inexistente';
		montar();

		const titulo = page.getByRole('heading', {
			level: 1,
			name: M.ingredientes.noEncontradoTitulo
		});
		await expect.element(titulo).toBeInTheDocument();
		await expect.element(page.getByText(M.ingredientes.noEncontradoTexto)).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
	});

	it('junta en una sola fila las cantidades de dos líneas de la misma receta', async () => {
		const id = await sembrar();
		const galletas = (await recetasConCantidadDeIngrediente(undefined, id))[0].recetaId;
		await agregarLinea(undefined, galletas, id, 1, 'kg');
		ruta.params.id = id;
		montar();

		const fila = page.getByRole('button', { name: 'Galletas, 600 gramos, 1 kilo' });
		await expect.element(fila).toBeInTheDocument();
		expect(document.querySelectorAll('[data-abre]')).toHaveLength(2);
	});

	it('no tiene violaciones de accesibilidad', async () => {
		ruta.params.id = await sembrar();
		montar();
		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Recetas con Harina' }))
			.toBeInTheDocument();

		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
