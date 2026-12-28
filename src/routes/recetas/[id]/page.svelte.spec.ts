import 'fake-indexeddb/auto';
import '../../../app.css';
import axe from 'axe-core';
import { goto } from '$app/navigation';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible, obtenerAvisoVisible } from '$lib/a11y/avisar.svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import {
	agregarGastoDeReceta,
	agregarLinea,
	agregarPresentacion,
	costoDeReceta,
	crearDecoracion,
	crearIngrediente,
	crearReceta,
	marcarDecoracionDeReceta,
	obtenerAjustes,
	obtenerReceta
} from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { aCentavos, formatear } from '$lib/dominio/dinero';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import Pagina from './+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' } }));
vi.mock('$app/state', () => ({ page: ruta }));
vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

const demora = vi.hoisted(() => ({ activa: false, resolver: null as (() => void) | null }));
const ausente = vi.hoisted(() => ({ activo: false }));
const sinLista = vi.hoisted(() => ({ activo: false }));
const demoraLista = vi.hoisted(() => ({ activa: false, resolver: null as (() => void) | null }));
const falloDuplicar = vi.hoisted(() => ({ activo: false }));
const demoraDuplicar = vi.hoisted(() => ({ activa: false, resolver: null as (() => void) | null }));
vi.mock('$lib/datos/consultas', async (importOriginal) => {
	const original = await importOriginal<typeof import('$lib/datos/consultas')>();
	return {
		...original,
		obtenerReceta: (base?: Parameters<typeof original.obtenerReceta>[0], recetaId?: string) => {
			if (ausente.activo) return Promise.resolve(undefined);
			if (!demora.activa) return original.obtenerReceta(base, recetaId!);
			return new Promise<Awaited<ReturnType<typeof original.obtenerReceta>>>((resolver) => {
				demora.resolver = () => void original.obtenerReceta(base, recetaId!).then(resolver);
			});
		},
		listarRecetasConPrecio: (base?: Parameters<typeof original.listarRecetasConPrecio>[0]) => {
			if (sinLista.activo) return Promise.resolve([]);
			if (!demoraLista.activa) return original.listarRecetasConPrecio(base);
			return new Promise<Awaited<ReturnType<typeof original.listarRecetasConPrecio>>>(
				(resolver) => {
					demoraLista.resolver = () => void original.listarRecetasConPrecio(base).then(resolver);
				}
			);
		},
		duplicarReceta: (
			base: Parameters<typeof original.crearReceta>[0] = undefined,
			recetaId = '',
			nombre = '',
			ahora?: number
		) => {
			if (falloDuplicar.activo) return Promise.reject(new Error('Fallo inesperado'));
			if (!demoraDuplicar.activa) return original.duplicarReceta(base, recetaId, nombre, ahora);
			return new Promise<string>((resolver) => {
				demoraDuplicar.resolver = () =>
					void original.duplicarReceta(base, recetaId, nombre, ahora).then(resolver);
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

function vaAntes(primero: Element, segundo: Element): boolean {
	return Boolean(primero.compareDocumentPosition(segundo) & Node.DOCUMENT_POSITION_FOLLOWING);
}

function filas(): HTMLButtonElement[] {
	return [...document.querySelectorAll<HTMLButtonElement>('ul.bloque > li > button.fila')];
}

async function guardarReceta(nombre = 'Galletas', piezas = 12, preparacion = ''): Promise<string> {
	return crearReceta(undefined, { nombre, piezas, recargoPorciento: null, preparacion });
}

async function guardarIngrediente(nombre: string, precioCentavos = 50000): Promise<string> {
	return crearIngrediente(undefined, {
		nombre,
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos
	});
}

async function guardarRecetaCompleta(): Promise<string> {
	const id = await guardarReceta(
		'Alfajores',
		12,
		'Hornear\nRellenar\nEmpanar\nEnfriar\nEmbolsar\nEntregar'
	);
	for (let n = 1; n <= 8; n++) {
		const ingrediente = await guardarIngrediente(`Ingrediente ${n}`);
		await agregarLinea(undefined, id, ingrediente, 100, 'g');
	}
	await agregarGastoDeReceta(undefined, id, 'Gas', 600, 'tanda', 1700000001000);
	await agregarGastoDeReceta(undefined, id, 'Bolsita', 50, 'pieza', 1700000002000);
	const crema = await crearDecoracion(undefined, { nombre: 'Crema', precioCentavos: 100 });
	await marcarDecoracionDeReceta(undefined, id, crema, true);
	return id;
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await db.recetas.clear();
	await db.lineasDeReceta.clear();
	await db.ingredientes.clear();
	await db.gastosDeReceta.clear();
	await db.decoraciones.clear();
	await db.decoracionesDeReceta.clear();
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	vi.mocked(goto).mockClear();
	demora.activa = false;
	demora.resolver = null;
	ausente.activo = false;
	sinLista.activo = false;
	demoraLista.activa = false;
	demoraLista.resolver = null;
	falloDuplicar.activo = false;
	demoraDuplicar.activa = false;
	demoraDuplicar.resolver = null;
	ruta.params.id = '';
	await page.viewport(414, 896);
});

describe('ficha de receta', () => {
	it('con un id que no existe, el h1 de no encontrada tiene el foco', async () => {
		ruta.params.id = 'inexistente';
		montar();

		const titulo = page.getByRole('heading', { level: 1, name: M.recetas.noEncontradaTitulo });
		await expect.element(titulo).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
	});

	it('muestra el nombre y Rinde sin las filas mientras llega la ficha', async () => {
		const ingrediente = await guardarIngrediente('Harina');
		const id = await guardarReceta('Galletas lentas');
		await agregarLinea(undefined, id, ingrediente, 500, 'g');
		demora.activa = true;
		ruta.params.id = id;
		montar();

		await esperar(() => expect(demora.resolver).toBeTypeOf('function'));
		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Galletas lentas' }))
			.toBeInTheDocument();
		expect(page.getByText(M.recetas.rinde(12)).elements()).toHaveLength(1);
		expect(filas()).toHaveLength(0);

		demora.resolver?.();
		demora.activa = false;
		await esperar(() => expect(filas()).toHaveLength(7));
	});

	it('muestra la receta de la ficha aunque la lista en memoria no la tenga', async () => {
		const id = await guardarReceta('Receta nueva');
		sinLista.activo = true;
		ruta.params.id = id;
		montar();

		const titulo = page.getByRole('heading', { level: 1, name: 'Receta nueva' });
		await expect.element(titulo).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
	});

	it('no decide no encontrada por la lista en memoria cuando la ficha dice que no existe', async () => {
		const id = 'inexistente-con-memoria';
		await db.recetas.add({
			id,
			nombre: 'Receta ausente',
			piezas: 12,
			recargoPorciento: null,
			preparacion: '',
			creadoEn: Date.now()
		});
		ausente.activo = true;
		demoraLista.activa = true;
		ruta.params.id = id;
		montar();

		const titulo = page.getByRole('heading', { level: 1, name: M.recetas.noEncontradaTitulo });
		await expect.element(titulo).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
		await esperar(() => expect(demoraLista.resolver).toBeTypeOf('function'));
		demoraLista.resolver?.();
		demoraLista.activa = false;

		expect(
			page.getByRole('heading', { level: 1, name: M.recetas.noEncontradaTitulo }).elements()
		).toHaveLength(1);
		expect(document.activeElement).toBe(titulo.element());
	});

	it('agrega una línea en vivo sin mover el foco de la fila Ingredientes', async () => {
		const harina = await guardarIngrediente('Harina');
		const azucar = await guardarIngrediente('Azúcar');
		const id = await guardarReceta('Galletas vivas');
		await agregarLinea(undefined, id, harina, 500, 'g');
		ruta.params.id = id;
		montar();
		await esperar(() => expect(filas()).toHaveLength(7));

		const fila = filas()[0];
		fila.focus();
		expect(document.activeElement).toBe(fila);

		await agregarLinea(undefined, id, azucar, 200, 'g');

		await esperar(() =>
			expect(fila.getAttribute('aria-label')).toMatch(/^Ingredientes: 2 ingredientes, /)
		);
		expect(document.activeElement).toBe(fila);
	});

	it('muestra el enlace Cocinar sin tandas en la dirección', async () => {
		const ingrediente = await guardarIngrediente('Harina');
		const id = await guardarReceta('Galletas para cocinar');
		await agregarLinea(undefined, id, ingrediente, 500, 'g');
		ruta.params.id = id;
		montar();

		const enlace = page.getByRole('link', { name: M.cocina.botonCocinar });
		await expect.element(enlace).toHaveAttribute('href', `/recetas/${id}/cocinar`);
	});

	it('no muestra el enlace Cocinar si la receta no tiene líneas ni pasos', async () => {
		const id = await guardarReceta('Galletas sin nada');
		ruta.params.id = id;
		montar();

		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Galletas sin nada' }))
			.toBeInTheDocument();
		expect(page.getByRole('link', { name: M.cocina.botonCocinar }).elements()).toHaveLength(0);
	});

	it('las seis filas llevan su resumen y su destino con una receta completa', async () => {
		const id = await guardarRecetaCompleta();
		ruta.params.id = id;
		montar();
		await esperar(() => expect(filas()).toHaveLength(7));

		const resumen = await costoDeReceta(undefined, id);
		const { moneda } = await obtenerAjustes();
		const importe = (centavosCc: number) => formatear(aCentavos(centavosCc), moneda);
		const esperadas: [string, string, string][] = [
			[
				M.recetas.verIngredientesTitulo,
				M.recetas.valorFilaIngredientes(8, importe(resumen.ingredientesCc)),
				`/recetas/${id}/ingredientes`
			],
			[
				M.recetas.verPreparacionTitulo,
				M.recetas.valorFilaPreparacion(6),
				`/recetas/${id}/preparacion`
			],
			[M.recetas.extrasTitulo, M.recetas.valorFilaExtras(3, '$24.00'), `/recetas/${id}/extras`],
			[M.comun.etiquetaPrecioDeVenta, M.comun.valorFilaConRecargo(null), `/recetas/${id}/precio`],
			[
				M.presentaciones.etiquetaTitulo,
				M.presentaciones.valorFila(0),
				`/recetas/${id}/presentaciones`
			],
			[
				M.recetas.resumenTitulo,
				M.recetas.valorFilaCostos(importe(resumen.porPiezaCc!)),
				`/recetas/${id}/costos`
			],
			[M.recetas.datosTitulo, M.recetas.valorFilaDatos, `/recetas/${id}/editar`]
		];

		const botones = filas();
		expect(botones.map((boton) => boton.getAttribute('aria-label'))).toEqual(
			esperadas.map(([titulo, valor]) => M.ajustes.nombreDeFila(titulo, valor))
		);
		expect(botones.map((boton) => boton.getAttribute('data-abre'))).toEqual(
			esperadas.map(([, , destino]) => destino)
		);
		expect(resumen.precioPiezaCentavos).toBe(5300);
		expect(resumen.gastosCc + resumen.decoracionesCc).toBe(240000);
	});
	it('las seis filas dicen cuándo no hay nada dentro', async () => {
		const id = await guardarReceta('Galletas vacías');
		ruta.params.id = id;
		montar();
		await esperar(() => expect(filas()).toHaveLength(7));

		const esperadas: [string, string, string][] = [
			[M.recetas.verIngredientesTitulo, M.recetas.valorFilaIngredientes(0, ''), 'ingredientes'],
			[M.recetas.verPreparacionTitulo, M.recetas.valorFilaPreparacion(0), 'preparacion'],
			[M.recetas.extrasTitulo, M.recetas.valorFilaExtras(0, ''), 'extras'],
			[M.comun.etiquetaPrecioDeVenta, M.comun.valorFilaConRecargo(null), 'precio'],
			[M.presentaciones.etiquetaTitulo, M.presentaciones.valorFila(0), 'presentaciones'],
			[M.recetas.resumenTitulo, M.recetas.valorFilaCostos(''), 'costos'],
			[M.recetas.datosTitulo, M.recetas.valorFilaDatos, 'editar']
		];

		const botones = filas();
		expect(botones.map((boton) => boton.getAttribute('aria-label'))).toEqual(
			esperadas.map(([titulo, valor]) => M.ajustes.nombreDeFila(titulo, valor))
		);
		expect(botones.map((boton) => boton.getAttribute('data-abre'))).toEqual(
			esperadas.map(([, , destino]) => `/recetas/${id}/${destino}`)
		);
	});

	it('pone nombre, rinde, precio, ganancia y Cocinar antes de las filas, sin títulos de sección y con 15 paradas', async () => {
		const id = await guardarRecetaCompleta();
		ruta.params.id = id;
		montar();
		await esperar(() => expect(filas()).toHaveLength(7));

		const resumen = await costoDeReceta(undefined, id);
		const { moneda } = await obtenerAjustes();
		const precio = formatear(resumen.precioPiezaCentavos!, moneda);
		const h1 = page.getByRole('heading', { level: 1, name: 'Alfajores' }).element();
		const rinde = page.getByText(M.recetas.rinde(12)).element();
		const bloquePrecio = document.querySelector('p.precio') as HTMLElement;
		const bloqueGanancia = document.querySelector('p.ganancia') as HTMLElement;
		const cocinar = page.getByRole('link', { name: M.cocina.botonCocinar }).element();
		const botones = filas();
		const duplicar = page
			.getByRole('button', { name: M.recetas.botonDuplicar, exact: true })
			.element();
		const borrar = page
			.getByRole('button', { name: M.recetas.eliminarEtiqueta, exact: true })
			.element();

		expect(vaAntes(h1, rinde)).toBe(true);
		expect(vaAntes(rinde, bloquePrecio)).toBe(true);
		expect(vaAntes(bloquePrecio, bloqueGanancia)).toBe(true);
		expect(vaAntes(bloqueGanancia, cocinar)).toBe(true);
		expect(vaAntes(cocinar, botones[0])).toBe(true);
		expect(vaAntes(botones[4], duplicar)).toBe(true);
		expect(vaAntes(duplicar, borrar)).toBe(true);
		expect(document.querySelectorAll('h2')).toHaveLength(0);
		expect(bloquePrecio.querySelector('.texto-encima')?.textContent).toBe(
			`${M.recetas.resumenEtiquetaPrecio} ${precio}`
		);
		expect(bloqueGanancia.textContent).toBe('Ganas $17.67, el 33 por ciento del precio.');
		expect(document.querySelectorAll('p.precio')).toHaveLength(1);
		expect(document.querySelectorAll('p.ganancia')).toHaveLength(1);
		expect(document.querySelectorAll('.boton-principal')).toHaveLength(1);
		expect(document.querySelector('.boton-principal')).toBe(cocinar);

		const paradas = [
			...document.querySelectorAll(
				'button, a[href], input, select, [tabindex]:not([tabindex="-1"])'
			)
		].filter(
			(elemento) =>
				!(elemento as HTMLElement).hasAttribute('disabled') &&
				!elemento.closest('[aria-hidden="true"]')
		);
		expect(paradas.length).toBeLessThanOrEqual(15);
		expect(paradas[0].textContent).toContain(M.comun.botonVolver);
		expect(paradas.at(-1)).toBe(borrar);
	});

	it('la fila de presentaciones va después de Precio de venta y dice Ninguna, Docena o cuántas hay', async () => {
		const id = await guardarReceta('Galletas con presentaciones');
		ruta.params.id = id;
		montar();
		await esperar(() => expect(filas()).toHaveLength(7));
		const precio = filas()[3];
		expect(filas()[4].getAttribute('aria-label')).toBe(
			M.ajustes.nombreDeFila(M.presentaciones.etiquetaTitulo, 'Ninguna')
		);

		await agregarPresentacion(undefined, id, 'Docena', 12, 38000);
		await esperar(() =>
			expect(filas()[4].getAttribute('aria-label')).toBe(
				M.ajustes.nombreDeFila(M.presentaciones.etiquetaTitulo, 'Docena')
			)
		);
		expect(vaAntes(precio, filas()[4])).toBe(true);

		await agregarPresentacion(undefined, id, 'Caja', 24, 72000);
		await agregarPresentacion(undefined, id, 'Media docena', 6, 20000);
		await esperar(() =>
			expect(filas()[4].getAttribute('aria-label')).toBe(
				M.ajustes.nombreDeFila(M.presentaciones.etiquetaTitulo, '3 presentaciones')
			)
		);
	});

	it('la fila de extras no dice por tanda cuando no hay importe', () => {
		expect(M.recetas.valorFilaExtras(3, '')).toBe('3 extras');
		expect(M.recetas.valorFilaExtras(3, '$24.00')).toBe('3 extras, $24.00 por tanda');
	});

	it('muestra el texto de vacío en lugar del precio cuando no hay ingredientes', async () => {
		const id = await guardarReceta('Galletas sin ingredientes');
		ruta.params.id = id;
		montar();

		await expect.element(page.getByText(M.recetas.resumenVacio)).toBeInTheDocument();
		expect(document.querySelector('p.precio')).toBeNull();
		expect(document.querySelector('p.ganancia')).toBeNull();
		expect(filas()).toHaveLength(7);
	});

	it('dice cuántos ingredientes faltan cuando uno ya no existe', async () => {
		const ingrediente = await guardarIngrediente('Harina');
		const id = await guardarReceta('Galletas incompletas');
		await agregarLinea(undefined, id, ingrediente, 500, 'g');
		await db.ingredientes.delete(ingrediente);
		ruta.params.id = id;
		montar();

		const avisoEsperado = 'Costo incompleto.';
		await expect.element(page.getByText(avisoEsperado)).toBeInTheDocument();
		const aviso = page.getByText(avisoEsperado).element();
		const cocinar = page.getByRole('link', { name: M.cocina.botonCocinar }).element();
		expect(vaAntes(aviso, cocinar)).toBe(true);
	});

	it('dice la ganancia y qué parte del precio es, en centavos, no en centésimas', async () => {
		const ingrediente = await guardarIngrediente('Harina', 15350);
		const id = await crearReceta(undefined, {
			nombre: 'Galletas con ganancia',
			piezas: 10,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(undefined, id, ingrediente, 1000, 'g');
		ruta.params.id = id;
		montar();

		await expect
			.element(page.getByText(`${M.recetas.resumenEtiquetaPrecio} $23.50`))
			.toBeInTheDocument();
		await expect
			.element(page.getByText('Ganas $8.15, el 35 por ciento del precio.'))
			.toBeInTheDocument();
	});

	it('no tiene violaciones de accesibilidad', async () => {
		const ingrediente = await guardarIngrediente('Harina');
		const id = await guardarReceta('Galletas accesibles');
		await agregarLinea(undefined, id, ingrediente, 500, 'g');
		ruta.params.id = id;
		montar();
		await esperar(() => expect(filas()).toHaveLength(7));

		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('duplica la receta con sus ingredientes, gastos y decoraciones, avisa y navega a la copia', async () => {
		const harina = await guardarIngrediente('Harina');
		const id = await guardarReceta('Galletas');
		await agregarLinea(undefined, id, harina, 500, 'g');
		await agregarGastoDeReceta(undefined, id, 'Gas', 1500, 'tanda', 1700000001000);
		const crema = await crearDecoracion(undefined, { nombre: 'Crema', precioCentavos: 2500 });
		await marcarDecoracionDeReceta(undefined, id, crema, true);
		ruta.params.id = id;
		montar();

		const boton = page.getByRole('button', { name: M.recetas.botonDuplicar, exact: true });
		await expect.element(boton).toBeInTheDocument();
		await expect.element(boton).not.toBeDisabled();

		await boton.click();

		await esperar(() => expect(vi.mocked(goto)).toHaveBeenCalledTimes(1));
		const destino = String(vi.mocked(goto).mock.calls[0][0]);
		expect(destino).toMatch(/^\/recetas\/.+/);
		const copia = destino.split('/').pop()!;
		expect(copia).not.toBe(id);
		expect(await obtenerReceta(undefined, copia)).toMatchObject({
			nombre: 'Galletas (copia)',
			piezas: 12
		});
		expect(await db.lineasDeReceta.where('recetaId').equals(copia).count()).toBe(1);
		expect(await db.gastosDeReceta.where('recetaId').equals(copia).count()).toBe(1);
		expect(await db.decoracionesDeReceta.where('recetaId').equals(copia).count()).toBe(1);
		expect(obtenerAvisoVisible()).toMatchObject({
			mensaje: M.recetas.duplicada,
			tipo: 'exito'
		});
	});

	it('avisa el error y no navega si falla la duplicación', async () => {
		const id = await guardarReceta('Galletas');
		ruta.params.id = id;
		montar();
		falloDuplicar.activo = true;

		await page.getByRole('button', { name: M.recetas.botonDuplicar, exact: true }).click();

		await esperar(() => expect(obtenerAvisoVisible()).not.toBeNull());
		expect(obtenerAvisoVisible()).toMatchObject({
			mensaje: M.recetas.errorDuplicar,
			tipo: 'error'
		});
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
		await expect
			.element(page.getByRole('button', { name: M.recetas.botonDuplicar, exact: true }))
			.not.toBeDisabled();
	});

	it('el botón queda deshabilitado mientras trabaja la duplicación', async () => {
		const id = await guardarReceta('Galletas');
		ruta.params.id = id;
		montar();
		demoraDuplicar.activa = true;
		const boton = page.getByRole('button', { name: M.recetas.botonDuplicar, exact: true });
		await expect.element(boton).toBeInTheDocument();

		await boton.click();

		await esperar(() => expect(demoraDuplicar.resolver).toBeTypeOf('function'));
		await expect.element(boton).toBeDisabled();
		demoraDuplicar.resolver?.();
		demoraDuplicar.activa = false;
		await esperar(() => expect(vi.mocked(goto)).toHaveBeenCalledTimes(1));
	});

	it('muestra el dibujo elegido en la ficha y, sin elegir, el que corresponde al nombre', async () => {
		const idElegido = await crearReceta(undefined, {
			nombre: 'Galletas con queso',
			piezas: 12,
			recargoPorciento: null,
			preparacion: '',
			dibujo: 'queso'
		});
		ruta.params.id = idElegido;
		const vista = render(Pagina);
		const tituloElegido = page.getByRole('heading', { level: 1, name: 'Galletas con queso' });
		await expect.element(tituloElegido).toBeInTheDocument();
		expect(document.querySelector('.blonda svg[data-gesto]')?.getAttribute('data-gesto')).toBe(
			'queso'
		);
		await vista.unmount();

		ruta.params.id = await guardarReceta('Tarta de manzana');
		montar();
		const tituloNombre = page.getByRole('heading', { level: 1, name: 'Tarta de manzana' });
		await expect.element(tituloNombre).toBeInTheDocument();
		expect(document.querySelector('.blonda svg[data-gesto]')?.getAttribute('data-gesto')).toBe(
			'pastel'
		);
	});

	it('a 400 px la blonda queda a la derecha del precio sin superponerse', async () => {
		await page.viewport(400, 896);
		const ingrediente = await guardarIngrediente('Harina', 15350);
		const id = await guardarReceta('Galletas anchas');
		await agregarLinea(undefined, id, ingrediente, 1000, 'g');
		ruta.params.id = id;
		montar();
		await esperar(() => expect(filas()).toHaveLength(7));

		const blonda = document.querySelector('.blonda') as HTMLElement;
		const precio = document.querySelector('p.precio') as HTMLElement;
		const datos = document.querySelector('.datos') as HTMLElement;
		const cajaBlonda = blonda.getBoundingClientRect();
		const cajaPrecio = precio.getBoundingClientRect();
		const cajaDatos = datos.getBoundingClientRect();

		expect(cajaBlonda.left).toBeGreaterThanOrEqual(cajaPrecio.right);
		expect(cajaBlonda.left).toBeGreaterThanOrEqual(cajaDatos.right);
		expect(cajaBlonda.right).toBeLessThanOrEqual(window.innerWidth);
	});

	it('agrupa el precio y la ganancia a 0,35rem y más cerca que de Cocinar', async () => {
		const id = await guardarRecetaCompleta();
		ruta.params.id = id;
		montar();
		await esperar(() => expect(filas()).toHaveLength(7));

		const precio = document.querySelector('p.precio') as HTMLElement;
		const ganancia = document.querySelector('p.ganancia') as HTMLElement;
		const grupo = precio.parentElement as HTMLElement;
		const cocinar = page
			.getByRole('link', { name: M.cocina.botonCocinar })
			.element() as HTMLElement;
		expect(grupo.classList.contains('grupo-de-precio')).toBe(true);
		expect(ganancia.parentElement).toBe(grupo);
		const sonda = document.createElement('div');
		sonda.style.display = 'grid';
		sonda.style.gap = '0.35rem';
		document.body.appendChild(sonda);
		expect(getComputedStyle(grupo).rowGap).toBe(getComputedStyle(sonda).rowGap);
		sonda.remove();

		const entrePrecioYGanancia =
			ganancia.getBoundingClientRect().top - precio.getBoundingClientRect().bottom;
		const entreGrupoYCocinar =
			cocinar.getBoundingClientRect().top - grupo.getBoundingClientRect().bottom;
		expect(entrePrecioYGanancia).toBeGreaterThan(0);
		expect(entrePrecioYGanancia).toBeLessThan(entreGrupoYCocinar);
	});

	it('deja el botón de borrar a 1,75rem de lo que tiene encima', async () => {
		const id = await guardarRecetaCompleta();
		ruta.params.id = id;
		montar();
		await esperar(() => expect(filas()).toHaveLength(7));

		const eliminar = document.querySelector('.pantalla > .eliminar') as HTMLElement;
		const anterior = eliminar.previousElementSibling as HTMLElement;
		const distancia =
			eliminar.getBoundingClientRect().top - anterior.getBoundingClientRect().bottom;
		const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
		expect(distancia).toBeCloseTo(1.75 * rem, 0);
	});
});
