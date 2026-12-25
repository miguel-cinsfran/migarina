import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import {
	actualizarDecoracion,
	crearDecoracion,
	crearReceta,
	marcarDecoracionDeReceta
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
		listarDecoraciones: (base?: Parameters<typeof original.listarDecoraciones>[0]) => {
			if (!demora.activa) return original.listarDecoraciones(base);
			return new Promise<Awaited<ReturnType<typeof original.listarDecoraciones>>>((resolver) => {
				demora.resolver = () => void original.listarDecoraciones(base).then(resolver);
			});
		}
	};
});

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];

function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
	return vista;
}

async function guardarDecoracion(nombre: string, precioCentavos = 200): Promise<string> {
	return crearDecoracion(undefined, { nombre, precioCentavos });
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await db.decoraciones.clear();
	await db.recetas.clear();
	await db.decoracionesDeReceta.clear();
	resetearSupresionAnuncioDeRuta();
	vi.restoreAllMocks();
	demora.activa = false;
	demora.resolver = null;
	ruta.params.id = '';
});

describe('ficha de decoración', () => {
	it('no muestra no encontrado hasta que llega la lista, y entonces enfoca el h1', async () => {
		demora.activa = true;
		ruta.params.id = 'inexistente';
		montar();

		expect(document.querySelector('h1')).toBeNull();
		await esperar(() => expect(demora.resolver).toBeTypeOf('function'));
		demora.resolver?.();
		demora.activa = false;

		const titulo = page.getByRole('heading', {
			level: 1,
			name: M.decoraciones.noEncontradoTitulo
		});
		await expect.element(titulo).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
	});

	it('con el dato guardado, el h1 dice su nombre y tiene el foco', async () => {
		ruta.params.id = await guardarDecoracion('Crema');
		const primera = montar();
		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Crema' }))
			.toBeInTheDocument();
		await primera.unmount();
		vistas.splice(vistas.indexOf(primera), 1);

		montar();
		const titulo = page.getByRole('heading', { level: 1, name: 'Crema' });
		expect(titulo.elements()).toHaveLength(1);
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
	});

	it('con un id que no existe, el h1 de no encontrado tiene el foco', async () => {
		await guardarDecoracion('Crema');
		ruta.params.id = 'inexistente';
		montar();
		const titulo = page.getByRole('heading', {
			level: 1,
			name: M.decoraciones.noEncontradoTitulo
		});
		await expect.element(titulo).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
	});

	it('con el foco en otro control, un cambio del nombre en la base actualiza el h1 y no mueve el foco', async () => {
		const id = await guardarDecoracion('Crema viva');
		ruta.params.id = id;
		montar();
		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Crema viva' }))
			.toBeInTheDocument();
		const enlace = page.getByRole('link', { name: M.decoraciones.botonEditarDatos }).element();
		enlace.focus();
		expect(document.activeElement).toBe(enlace);

		await actualizarDecoracion(undefined, id, { nombre: 'Crema nueva', precioCentavos: 200 });

		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Crema nueva' }))
			.toBeInTheDocument();
		expect(document.activeElement).toBe(enlace);
	});

	it('muestra la fila Recetas que la llevan con su cuenta y destino', async () => {
		const id = await guardarDecoracion('Crema con recetas');
		const galletas = await crearReceta(undefined, {
			nombre: 'Galletas',
			piezas: 24,
			recargoPorciento: null,
			preparacion: ''
		});
		const tarta = await crearReceta(undefined, {
			nombre: 'Tarta',
			piezas: 8,
			recargoPorciento: null,
			preparacion: ''
		});
		await marcarDecoracionDeReceta(undefined, galletas, id, true);
		await marcarDecoracionDeReceta(undefined, tarta, id, true);
		ruta.params.id = id;
		montar();

		const fila = page.getByRole('button', { name: 'Recetas que lo llevan: 2 recetas' });
		await expect.element(fila).toBeInTheDocument();
		expect(fila.element().getAttribute('data-abre')).toBe(`/decoraciones/${id}/recetas`);
		const editar = page.getByRole('link', { name: M.decoraciones.botonEditarDatos }).element();
		expect(fila.element().compareDocumentPosition(editar) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING
		);
	});

	it('no tiene violaciones de accesibilidad', async () => {
		ruta.params.id = await guardarDecoracion('Crema accesible');
		montar();
		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Crema accesible' }))
			.toBeInTheDocument();

		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
