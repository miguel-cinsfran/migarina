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
	crearMercancia,
	crearReceta,
	registrarCompra
} from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import { sonido } from '$lib/sonido/sonido';
import Pagina from './+page.svelte';

const compartir = vi.hoisted(() =>
	vi.fn(async (): Promise<'copiado' | 'compartido' | 'cancelado' | 'fallo'> => 'copiado')
);
vi.mock('$lib/interfaz/compartir', () => ({ compartirTexto: compartir }));

const demora = vi.hoisted(() => ({
	activa: false,
	resolver: null as (() => void) | null,
	leidas: 0
}));
vi.mock('$lib/datos/consultas', async (importOriginal) => {
	const original = await importOriginal<typeof import('$lib/datos/consultas')>();
	return {
		...original,
		obtenerAjustes: async (base?: Parameters<typeof original.obtenerAjustes>[0]) => {
			const valor = await original.obtenerAjustes(base);
			demora.leidas += 1;
			return valor;
		},
		listarRecetasConPrecio: async (
			base?: Parameters<typeof original.listarRecetasConPrecio>[0]
		) => {
			const valor = await original.listarRecetasConPrecio(base);
			demora.leidas += 1;
			return valor;
		},
		listarMercanciasConCosto: (base?: Parameters<typeof original.listarMercanciasConCosto>[0]) => {
			if (!demora.activa) return original.listarMercanciasConCosto(base);
			return new Promise<Awaited<ReturnType<typeof original.listarMercanciasConCosto>>>(
				(resolver) => {
					demora.resolver = () => void original.listarMercanciasConCosto(base).then(resolver);
				}
			);
		}
	};
});

const sinRegion = { rules: { region: { enabled: false } } };
const tituloInicial = document.title;
const vistas: ReturnType<typeof render>[] = [];

function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
	return vista;
}

async function sembrarPrecios() {
	const harina = await crearIngrediente(undefined, {
		nombre: 'Harina',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 1000
	});
	const galletas = await crearReceta(undefined, {
		nombre: 'Galletas',
		piezas: 4,
		recargoPorciento: null,
		preparacion: ''
	});
	await agregarLinea(undefined, galletas, harina, 500, 'g');
	await crearReceta(undefined, {
		nombre: 'Sin ingredientes',
		piezas: 12,
		recargoPorciento: null,
		preparacion: ''
	});
	const platos = await crearMercancia(undefined, 'Platos', null);
	await registrarCompra(undefined, platos, 10, 1500, [{ concepto: 'Pasaje', montoCentavos: 2000 }]);
	await crearMercancia(undefined, 'Sin compras', null);
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await Promise.all([
		db.ingredientes.clear(),
		db.cambiosDePrecio.clear(),
		db.recetas.clear(),
		db.lineasDeReceta.clear(),
		db.gastosDeReceta.clear(),
		db.decoraciones.clear(),
		db.decoracionesDeReceta.clear(),
		db.mercancias.clear(),
		db.compras.clear(),
		db.gastosDeCompra.clear()
	]);
	compartir.mockReset();
	compartir.mockResolvedValue('copiado');
	demora.activa = false;
	demora.resolver = null;
	demora.leidas = 0;
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	document.title = tituloInicial;
});

describe('pantalla de lista de precios', () => {
	it('muestra cargando hasta que llegan las mercancías, y vacía al resolver sin filas', async () => {
		demora.activa = true;
		montar();

		await esperar(() => expect(demora.resolver).toBeTypeOf('function'));
		await esperar(() => expect(demora.leidas).toBeGreaterThanOrEqual(2));
		await expect
			.element(page.getByText(M.listaDePrecios.cargando, { exact: true }))
			.toBeInTheDocument();
		expect(page.getByText(M.listaDePrecios.vacia, { exact: true }).elements()).toEqual([]);

		demora.resolver?.();
		demora.activa = false;
		await expect
			.element(page.getByText(M.listaDePrecios.vacia, { exact: true }))
			.toBeInTheDocument();
		expect(page.getByText(M.listaDePrecios.cargando, { exact: true }).elements()).toEqual([]);
	});

	it('muestra solo las recetas con precio y las mercancías con compra', async () => {
		await sembrarPrecios();
		montar();

		await expect
			.element(page.getByRole('heading', { level: 2, name: M.listaDePrecios.recetasTitulo }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('heading', { level: 2, name: M.listaDePrecios.mercanciasTitulo }))
			.toBeInTheDocument();
		const filaGalletas = page
			.getByRole('listitem')
			.filter({ hasText: 'Galletas: $2.00 por pieza' });
		await expect.element(filaGalletas).toBeInTheDocument();
		expect(filaGalletas.element().querySelector('.texto-encima')?.textContent).toBe(
			'Galletas: $2.00 por pieza'
		);
		expect(filaGalletas.element().querySelector('.principal')?.textContent).toBe('Galletas');
		expect(filaGalletas.element().querySelector('.precio')?.textContent).toBe('$2.00');
		expect(filaGalletas.element().querySelector('.nota')?.textContent).toBe('por pieza');
		for (const visible of document.querySelectorAll('li .textos'))
			expect(visible.closest('[aria-hidden="true"]')).not.toBeNull();
		const filaPlatos = page.getByRole('listitem').filter({ hasText: 'Platos: $25.50 por unidad' });
		await expect.element(filaPlatos).toBeInTheDocument();
		expect(filaPlatos.element().querySelector('.principal')?.textContent).toBe('Platos');
		expect(filaPlatos.element().querySelector('.precio')?.textContent).toBe('$25.50');
		expect(filaPlatos.element().querySelector('.nota')?.textContent).toBe('por unidad');
		expect(page.getByText(/Sin ingredientes/).elements()).toEqual([]);
		expect(page.getByText(/Sin compras/).elements()).toEqual([]);
		expect(page.getByText(M.listaDePrecios.descripcion).elements()).toEqual([]);
	});

	it('muestra las dos filas cuando dos recetas se llaman igual y tienen distinto precio', async () => {
		const harina = await crearIngrediente(undefined, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 1000
		});
		const primera = await crearReceta(undefined, {
			nombre: 'Galletas',
			piezas: 4,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(undefined, primera, harina, 500, 'g');
		const segunda = 'galletas-segunda';
		await db.recetas.add({
			id: segunda,
			nombre: 'Galletas',
			piezas: 2,
			recargoPorciento: null,
			preparacion: '',
			creadoEn: Date.now()
		});
		await agregarLinea(undefined, segunda, harina, 500, 'g');
		montar();

		await expect
			.element(page.getByRole('listitem').filter({ hasText: 'Galletas: $2.00 por pieza' }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('listitem').filter({ hasText: 'Galletas: $4.00 por pieza' }))
			.toBeInTheDocument();
	});

	it('muestra las presentaciones debajo de su receta y las incluye al compartir', async () => {
		await sembrarPrecios();
		const galletas = (await db.recetas.toArray()).find((receta) => receta.nombre === 'Galletas')!;
		await agregarPresentacion(undefined, galletas.id, 'Docena', 12, 38000);
		montar();

		const fila = page.getByRole('listitem').filter({ hasText: 'Galletas, Docena: $380.00' });
		await expect.element(fila).toBeInTheDocument();
		expect(fila.element().querySelector('.principal')?.textContent).toBe('Galletas');
		expect(fila.element().querySelector('.detalle')?.textContent).toBe('Docena');
		expect(fila.element().querySelector('.precio')?.textContent).toBe('$380.00');
		expect(fila.element().querySelector('.nota')).toBeNull();
		await page.getByRole('button', { name: M.listaDePrecios.botonCompartir }).click();
		await esperar(() => expect(compartir).toHaveBeenCalledOnce());
		expect(compartir.mock.calls[0]).toEqual([
			'Lista de precios\nGalletas: $2.00 por pieza\nGalletas, Docena: $380.00\nPlatos: $25.50 por unidad'
		]);
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('muestra una receta sin precio por pieza solo por sus presentaciones y la comparte igual', async () => {
		const galletas = await crearReceta(undefined, {
			nombre: 'Galletas sin ingredientes',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarPresentacion(undefined, galletas, 'Docena', 12, 38000);
		montar();

		await expect
			.element(
				page.getByRole('listitem').filter({ hasText: 'Galletas sin ingredientes, Docena: $380.00' })
			)
			.toBeInTheDocument();
		expect(document.body.textContent).not.toContain('por pieza');
		await page.getByRole('button', { name: M.listaDePrecios.botonCompartir }).click();
		await esperar(() => expect(compartir).toHaveBeenCalledOnce());
		expect(compartir.mock.calls[0]).toEqual([
			'Lista de precios\nGalletas sin ingredientes, Docena: $380.00'
		]);
	});

	it('muestra el párrafo vacío y ningún botón cuando no hay precios', async () => {
		montar();

		await expect
			.element(page.getByText(M.listaDePrecios.vacia, { exact: true }))
			.toBeInTheDocument();
		expect(page.getByText(M.listaDePrecios.descripcion).elements()).toEqual([]);
		expect(page.getByRole('button', { name: M.listaDePrecios.botonCompartir }).elements()).toEqual(
			[]
		);
	});

	it('comparte el texto exacto al pulsar el botón', async () => {
		await sembrarPrecios();
		montar();

		const boton = page.getByRole('button', { name: M.listaDePrecios.botonCompartir });
		await expect.element(boton).toBeInTheDocument();
		expect(boton.element().hasAttribute('disabled')).toBe(false);
		await boton.click();

		await esperar(() => expect(compartir).toHaveBeenCalledOnce());
		expect(compartir.mock.calls[0]).toEqual([
			'Lista de precios\nGalletas: $2.00 por pieza\nPlatos: $25.50 por unidad'
		]);
	});

	it('avisa que la lista se copió', async () => {
		await sembrarPrecios();
		montar();

		await page.getByRole('button', { name: M.listaDePrecios.botonCompartir }).click();

		await esperar(() => expect(obtenerAvisoVisible()?.mensaje).toBe('Lista de precios copiada.'));
		expect(obtenerAvisoVisible()?.tipo).toBe('exito');
	});

	it('avisa el fallo con tipo error y reproduce el sonido', async () => {
		await sembrarPrecios();
		compartir.mockResolvedValue('fallo');
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar();

		await page.getByRole('button', { name: M.listaDePrecios.botonCompartir }).click();

		await esperar(() =>
			expect(obtenerAvisoVisible()?.mensaje).toBe(M.listaDePrecios.errorCompartir)
		);
		expect(obtenerAvisoVisible()?.tipo).toBe('error');
		expect(reproducir).toHaveBeenCalledWith('error');
		reproducir.mockRestore();
	});

	it.each([
		{ resultado: 'copiado', esperado: 'compartido' },
		{ resultado: 'compartido', esperado: 'compartido' },
		{ resultado: 'fallo', esperado: 'error' }
	] as const)(
		'reproduce $esperado cuando compartir devuelve $resultado',
		async ({ resultado, esperado }) => {
			await sembrarPrecios();
			compartir.mockResolvedValue(resultado);
			const reproducir = vi.spyOn(sonido, 'reproducir');
			montar();

			await page.getByRole('button', { name: M.listaDePrecios.botonCompartir }).click();

			await esperar(() => expect(reproducir).toHaveBeenCalledWith(esperado));
			expect(reproducir.mock.calls.map(([evento]) => evento)).not.toContain(
				esperado === 'compartido' ? 'error' : 'compartido'
			);
			reproducir.mockRestore();
		}
	);

	it('ignora otra pulsación mientras comparte sin deshabilitar el botón', async () => {
		await sembrarPrecios();
		let resolver!: (resultado: 'copiado' | 'compartido' | 'cancelado' | 'fallo') => void;
		compartir.mockImplementation(() => new Promise((resuelto) => (resolver = resuelto)));
		montar();

		const boton = page.getByRole('button', { name: M.listaDePrecios.botonCompartir });
		await expect.element(boton).toBeInTheDocument();
		await boton.click();
		await esperar(() => expect(compartir).toHaveBeenCalledOnce());
		expect(boton.element().hasAttribute('disabled')).toBe(false);
		await boton.click();
		expect(compartir).toHaveBeenCalledOnce();
		resolver('copiado');
	});

	it('no tiene violaciones de accesibilidad', async () => {
		await sembrarPrecios();
		montar();
		await expect
			.element(page.getByRole('button', { name: M.listaDePrecios.botonCompartir }))
			.toBeInTheDocument();

		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
