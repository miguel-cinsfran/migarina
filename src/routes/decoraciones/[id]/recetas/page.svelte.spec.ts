import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { prepararLlegada, resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import {
	crearDecoracion,
	crearReceta,
	marcarDecoracionDeReceta,
	recetasConDecoracion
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
		recetasConDecoracion: (
			base?: Parameters<typeof original.recetasConDecoracion>[0],
			id?: string
		) => {
			if (!demora.activa) return original.recetasConDecoracion(base, id!);
			return new Promise<Awaited<ReturnType<typeof original.recetasConDecoracion>>>((resolver) => {
				demora.resolver = () => void original.recetasConDecoracion(base, id!).then(resolver);
			});
		}
	};
});

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];

function montar() {
	vistas.push(render(Pagina));
}

async function sembrar(): Promise<string> {
	const id = await crearDecoracion(undefined, { nombre: 'Crema', precioCentavos: 3500 });
	const galletas = await crearReceta(undefined, {
		nombre: 'Galletas',
		piezas: 24,
		recargoPorciento: null,
		preparacion: ''
	});
	const tarta = await crearReceta(undefined, {
		nombre: 'Tarta',
		piezas: 1,
		recargoPorciento: null,
		preparacion: ''
	});
	await marcarDecoracionDeReceta(undefined, galletas, id, true);
	await marcarDecoracionDeReceta(undefined, tarta, id, true);
	return id;
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await Promise.all([db.decoraciones.clear(), db.recetas.clear(), db.decoracionesDeReceta.clear()]);
	resetearSupresionAnuncioDeRuta();
	prepararLlegada(null);
	demora.activa = false;
	demora.resolver = null;
	ruta.params.id = '';
});

describe('recetas que llevan una decoración', () => {
	it('muestra el h1 y cuántas piezas rinde cada receta', async () => {
		ruta.params.id = await sembrar();
		montar();

		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Recetas con Crema' }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: M.comun.volverA('Crema') }))
			.toBeInTheDocument();
		const galletas = page.getByRole('button', { name: 'Galletas, Rinde 24 piezas' });
		const tarta = page.getByRole('button', { name: 'Tarta, Rinde 1 pieza' });
		await expect.element(galletas).toBeInTheDocument();
		await expect.element(tarta).toBeInTheDocument();
		expect(galletas.element().getAttribute('data-abre')).toMatch(/^\/recetas\//);
	});

	it('avisa cuando ninguna receta lleva la decoración', async () => {
		ruta.params.id = await crearDecoracion(undefined, {
			nombre: 'Crema sola',
			precioCentavos: 200
		});
		montar();

		await expect.element(page.getByText('Ninguna receta lleva Crema sola.')).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(document.querySelector('h1')));
	});

	it('dice que está cargando y no que no hay recetas mientras llegan los datos', async () => {
		const id = await sembrar();
		demora.activa = true;
		ruta.params.id = id;
		montar();

		await expect.element(page.getByText(M.recetas.cargando)).toBeInTheDocument();
		expect(page.getByText('Ninguna receta lleva Crema.').elements()).toEqual([]);
		await esperar(() => expect(demora.resolver).toBeTypeOf('function'));
		demora.resolver?.();
		demora.activa = false;
		await expect
			.element(page.getByRole('button', { name: 'Galletas, Rinde 24 piezas' }))
			.toBeInTheDocument();
	});

	it('sin nombre no dibuja h1 y al llegar lo dibuja con el nombre y el foco', async () => {
		const id = await sembrar();
		demora.activa = true;
		ruta.params.id = id;
		montar();

		await expect.element(page.getByText(M.recetas.cargando)).toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: M.comun.volverA('Extra') }))
			.toBeInTheDocument();
		expect(page.getByRole('heading').elements()).toEqual([]);
		await esperar(() => expect(demora.resolver).toBeTypeOf('function'));
		demora.resolver?.();
		demora.activa = false;

		const titulo = page.getByRole('heading', { level: 1, name: 'Recetas con Crema' });
		await expect.element(titulo).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
	});

	it('pone el foco una sola vez cuando ya están el nombre y las filas, en la fila de llegada', async () => {
		const id = await sembrar();
		const filas = await recetasConDecoracion(undefined, id);
		prepararLlegada(`/recetas/${filas[0].recetaId}`);
		ruta.params.id = id;
		const main = document.createElement('main');
		document.body.append(main);
		vistas.push(render(Pagina, { target: main }));

		const fila = page.getByRole('button', { name: 'Galletas, Rinde 24 piezas' });
		await expect.element(fila).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(fila.element()));
	});

	it('muestra el texto de no encontrado cuando la decoración no existe', async () => {
		ruta.params.id = 'inexistente';
		montar();

		const titulo = page.getByRole('heading', {
			level: 1,
			name: M.decoraciones.noEncontradoTitulo
		});
		await expect.element(titulo).toBeInTheDocument();
		await expect.element(page.getByText(M.decoraciones.noEncontradoTexto)).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
	});

	it('no tiene violaciones de accesibilidad', async () => {
		ruta.params.id = await sembrar();
		montar();
		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Recetas con Crema' }))
			.toBeInTheDocument();

		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
