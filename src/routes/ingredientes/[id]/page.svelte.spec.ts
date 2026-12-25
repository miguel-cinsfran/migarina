import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible, obtenerAvisoVisible } from '$lib/a11y/avisar.svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import { agregarLinea, anotarPrecio, crearIngrediente, crearReceta } from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { formatear } from '$lib/dominio/dinero';
import type { Moneda } from '$lib/dominio/tipos';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import { reproductorDeAudio } from '$lib/sonido/reproductor';
import { sonido } from '$lib/sonido/sonido';
import Pagina from './+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' } }));
vi.mock('$app/state', () => ({ page: ruta }));

const demora = vi.hoisted(() => ({ activa: false, resolver: null as (() => void) | null }));
vi.mock('$lib/datos/consultas', async (importOriginal) => {
	const original = await importOriginal<typeof import('$lib/datos/consultas')>();
	return {
		...original,
		listarIngredientes: (base?: Parameters<typeof original.listarIngredientes>[0]) => {
			if (!demora.activa) return original.listarIngredientes(base);
			return new Promise<Awaited<ReturnType<typeof original.listarIngredientes>>>((resolver) => {
				demora.resolver = () => void original.listarIngredientes(base).then(resolver);
			});
		}
	};
});

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };
const sinRegion = { rules: { region: { enabled: false } } };
const reproducir = vi.fn(async () => undefined);
const espiarCargar = () => vi.spyOn(reproductorDeAudio, 'cargar').mockReturnValue({ reproducir });
const vistas: ReturnType<typeof render>[] = [];

function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
	return vista;
}

async function guardarIngrediente(nombre: string, precioCentavos = 50000): Promise<string> {
	return crearIngrediente(undefined, {
		nombre,
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos
	});
}

function precioEsperado(centavos: number): string {
	return M.ingredientes.precioActual(formatear(centavos, moneda), '1 kilo');
}

beforeEach(() => {
	espiarCargar();
	sonido.habilitar(true);
});

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await db.ingredientes.clear();
	await db.cambiosDePrecio.clear();
	await db.recetas.clear();
	await db.lineasDeReceta.clear();
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	reproducir.mockClear();
	demora.activa = false;
	demora.resolver = null;
	ruta.params.id = '';
});

describe('ficha de ingrediente', () => {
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
			name: M.ingredientes.noEncontradoTitulo
		});
		await expect.element(titulo).toBeInTheDocument();
		expect(document.activeElement).toBe(titulo.element());
	});

	it('abre al instante desde la lista en memoria, muestra el nombre y el precio, y enfoca el h1', async () => {
		ruta.params.id = await guardarIngrediente('Harina');
		const primera = montar();
		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Harina' }))
			.toBeInTheDocument();
		await expect.element(page.getByText(precioEsperado(50000))).toBeInTheDocument();
		await primera.unmount();
		vistas.splice(vistas.indexOf(primera), 1);

		montar();
		const titulo = page.getByRole('heading', { level: 1, name: 'Harina' });
		expect(titulo.elements()).toHaveLength(1);
		expect(page.getByText(precioEsperado(50000)).elements()).toHaveLength(1);
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
	});

	it('muestra el precio nuevo de la base sin mover el foco del botón Anotar precio', async () => {
		const id = await guardarIngrediente('Harina viva');
		ruta.params.id = id;
		montar();
		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Harina viva' }))
			.toBeInTheDocument();
		const boton = page.getByRole('button', { name: M.ingredientes.anotarPrecio }).element();
		boton.focus();
		expect(document.activeElement).toBe(boton);

		await anotarPrecio(undefined, id, 65000, 1000);

		await expect.element(page.getByText(precioEsperado(65000))).toBeInTheDocument();
		expect(document.activeElement).toBe(boton);
	});

	it('oculta el botón Anotar precio al abrir el formulario y le devuelve el foco al cancelar', async () => {
		const id = await guardarIngrediente('Harina con formulario');
		ruta.params.id = id;
		montar();
		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Harina con formulario' }))
			.toBeInTheDocument();

		await page.getByRole('button', { name: M.ingredientes.anotarPrecio }).click();

		expect(page.getByRole('button', { name: M.ingredientes.anotarPrecio }).elements()).toHaveLength(
			0
		);
		expect(document.activeElement).toBe(
			page.getByLabelText(M.ingredientes.etiquetaPrecio).element()
		);

		await page.getByRole('button', { name: M.comun.botonCancelar }).click();

		const boton = page.getByRole('button', { name: M.ingredientes.anotarPrecio });
		await expect.element(boton).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(boton.element()));
	});

	it('al anotar un precio conserva el aviso, el sonido, el cierre y el foco', async () => {
		const id = await guardarIngrediente('Harina con precio');
		ruta.params.id = id;
		montar();
		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Harina con precio' }))
			.toBeInTheDocument();

		await page.getByRole('button', { name: M.ingredientes.anotarPrecio }).click();
		await page.getByLabelText(M.ingredientes.etiquetaPrecio).fill('650');
		await page.getByRole('button', { name: M.ingredientes.botonGuardarPrecio }).click();

		await esperar(() => expect(obtenerAvisoVisible()?.mensaje).toContain('Harina con precio'));
		expect(reproducir).toHaveBeenCalled();
		expect(
			page.getByRole('button', { name: M.ingredientes.botonGuardarPrecio }).elements()
		).toHaveLength(0);
		const boton = page.getByRole('button', { name: M.ingredientes.anotarPrecio }).element();
		expect(document.activeElement).toBe(boton);
		await expect.element(page.getByText(precioEsperado(65000))).toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: 'Historial de precios: 2 precios' }))
			.toBeInTheDocument();
	});

	it('muestra las dos filas de la ficha con su cuenta y destino, antes de Cambiar nombre y Borrar', async () => {
		const id = await guardarIngrediente('Harina con filas');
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
		ruta.params.id = id;
		montar();

		const recetas = page.getByRole('button', { name: 'Recetas que lo llevan: 2 recetas' });
		const historial = page.getByRole('button', { name: 'Historial de precios: 1 precio' });
		await expect.element(recetas).toBeInTheDocument();
		await expect.element(historial).toBeInTheDocument();
		expect(recetas.element().getAttribute('data-abre')).toBe(`/ingredientes/${id}/recetas`);
		expect(historial.element().getAttribute('data-abre')).toBe(`/ingredientes/${id}/historial`);

		const cambiar = page.getByRole('link', { name: M.ingredientes.botonCambiarNombre }).element();
		const borrar = page.getByRole('button', { name: M.ingredientes.eliminarEtiqueta }).element();
		expect(
			recetas.element().compareDocumentPosition(cambiar) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
		expect(
			historial.element().compareDocumentPosition(cambiar) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
		expect(cambiar.compareDocumentPosition(borrar) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING
		);
	});

	it('nombra la cantidad en mililitros al anotar precio de un ingrediente de volumen', async () => {
		const id = await crearIngrediente(undefined, {
			nombre: 'Aceite',
			familia: 'volumen',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		ruta.params.id = id;
		montar();
		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Aceite' }))
			.toBeInTheDocument();

		await page.getByRole('button', { name: M.ingredientes.anotarPrecio }).click();

		await expect
			.element(page.getByRole('textbox', { name: 'Cantidad comprada, en mililitros', exact: true }))
			.toBeInTheDocument();
	});

	it('no tiene violaciones de accesibilidad', async () => {
		ruta.params.id = await guardarIngrediente('Harina accesible');
		montar();
		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Harina accesible' }))
			.toBeInTheDocument();

		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
