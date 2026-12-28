import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible, obtenerAvisoVisible } from '$lib/a11y/avisar.svelte';
import { prepararLlegada, resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import {
	crearMercancia,
	listarComprasDeMercancia,
	listarMercanciasConCosto,
	registrarCompra
} from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import { sonido } from '$lib/sonido/sonido';
import Pagina from './+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' } }));
vi.mock('$app/state', () => ({ page: ruta }));

const demora = vi.hoisted(() => ({ activa: false, resolver: null as (() => void) | null }));
vi.mock('$lib/datos/consultas', async (importOriginal) => {
	const original = await importOriginal<typeof import('$lib/datos/consultas')>();
	return {
		...original,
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
const vistas: ReturnType<typeof render>[] = [];

const abril = new Date(2026, 3, 3, 12, 0, 0).getTime();
const mayo = new Date(2026, 4, 3, 12, 0, 0).getTime();

function montar() {
	vistas.push(render(Pagina));
}

async function sembrar(): Promise<string> {
	const id = await crearMercancia(undefined, 'Tuppers', null);
	await registrarCompra(undefined, id, 5, 2000, [], abril);
	await registrarCompra(
		undefined,
		id,
		10,
		1500,
		[{ concepto: 'Pasaje', montoCentavos: 2000 }],
		mayo
	);
	return id;
}

beforeEach(() => {
	sonido.habilitar(true);
});

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await db.mercancias.clear();
	await db.compras.clear();
	await db.gastosDeCompra.clear();
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	prepararLlegada(null);
	vi.restoreAllMocks();
	demora.activa = false;
	demora.resolver = null;
	ruta.params.id = '';
});

describe('compras de una mercancía', () => {
	it('muestra el h1 y cada compra en una sola parada con sus gastos, de la más reciente a la más vieja', async () => {
		ruta.params.id = await sembrar();
		montar();

		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Compras de Tuppers' }))
			.toBeInTheDocument();
		const filas = await page.getByRole('button', { expanded: false }).all();
		expect(filas.map((fila) => fila.element().getAttribute('aria-label'))).toEqual([
			'3 de mayo de 2026: 10 unidades a $15.00, gastos Pasaje $20.00. Cada uno costó $17.00.',
			'3 de abril de 2026: 5 unidades a $20.00, gastos $0.00. Cada uno costó $20.00.'
		]);
		const conGastos = filas[0].element();
		expect(conGastos.querySelector('.principal')?.textContent).toBe('3 de mayo de 2026');
		expect(conGastos.querySelector('.detalle')?.textContent).toBe(
			'10 unidades a $15.00, más $20.00 de gastos'
		);
		expect(conGastos.querySelector('.importe')?.textContent).toBe('$17.00');
		expect(conGastos.querySelector('.nota')?.textContent).toBe('cada uno');
		const sinGastos = filas[1].element();
		expect(sinGastos.querySelector('.detalle')?.textContent).toBe('5 unidades a $20.00');
		expect(sinGastos.querySelector('.importe')?.textContent).toBe('$20.00');
	});

	it('a la vista suma todos los gastos de una compra', async () => {
		const id = await crearMercancia(undefined, 'Moldes', null);
		await registrarCompra(undefined, id, 10, 1500, [
			{ concepto: 'Pasaje', montoCentavos: 2000 },
			{ concepto: 'Bolsas', montoCentavos: 500 }
		]);
		ruta.params.id = id;
		montar();

		await expect.element(page.getByRole('button', { expanded: false })).toBeInTheDocument();
		expect(document.querySelector('.detalle')?.textContent).toBe(
			'10 unidades a $15.00, más $25.00 de gastos'
		);
	});

	it('abre una compra con los valores con que empieza y la corrige sin cambiar la fecha', async () => {
		const id = await sembrar();
		ruta.params.id = id;
		montar();

		const reproducir = vi.spyOn(sonido, 'reproducir');
		await page
			.getByRole('button', {
				name: '3 de mayo de 2026: 10 unidades a $15.00, gastos Pasaje $20.00. Cada uno costó $17.00.'
			})
			.click();
		await expect
			.element(page.getByRole('textbox', { name: M.mercancias.etiquetaCantidad }))
			.toHaveValue('10');
		await expect
			.element(page.getByRole('textbox', { name: M.mercancias.etiquetaPrecio }))
			.toHaveValue('15');
		await expect
			.element(page.getByRole('textbox', { name: 'Concepto' }).first())
			.toHaveValue('Pasaje');

		await page.getByRole('textbox', { name: M.mercancias.etiquetaCantidad }).fill('20');
		await page.getByRole('button', { name: M.mercancias.botonGuardarCompra }).click();

		await esperar(() => expect(obtenerAvisoVisible()?.mensaje).toBe('Compra corregida.'));
		expect(reproducir).toHaveBeenCalledWith('guardado');
		const compras = await listarComprasDeMercancia(undefined, id);
		expect(compras[0].fecha).toBe(mayo);
		expect(compras[0].cantidad).toBe(20);
		expect((await listarMercanciasConCosto(undefined))[0].precioVentaCentavos).toBe(2400);
		await expect
			.element(
				page.getByRole('button', {
					name: '3 de mayo de 2026: 20 unidades a $15.00, gastos Pasaje $20.00. Cada uno costó $16.00.'
				})
			)
			.toBeInTheDocument();
	});

	it('quitar pregunta, avisa, suena y lleva el foco a la compra que ocupa su lugar', async () => {
		const id = await sembrar();
		ruta.params.id = id;
		montar();

		const reproducir = vi.spyOn(sonido, 'reproducir');
		await page
			.getByRole('button', {
				name: '3 de mayo de 2026: 10 unidades a $15.00, gastos Pasaje $20.00. Cada uno costó $17.00.'
			})
			.click();
		await page
			.getByRole('button', { name: `Quitar la compra del 3 de mayo de 2026, 10 unidades a $15.00` })
			.click();
		await expect
			.element(page.getByText('¿Quitar la compra del 3 de mayo de 2026?', { exact: false }))
			.toBeInTheDocument();
		expect(await listarComprasDeMercancia(undefined, id)).toHaveLength(2);

		await page.getByRole('button', { name: M.comun.botonSiEliminar }).click();

		await esperar(() => expect(obtenerAvisoVisible()?.mensaje).toBe('Compra quitada.'));
		expect(reproducir).toHaveBeenCalledWith('quitado');
		await esperar(() =>
			expect(document.activeElement).toBe(
				page
					.getByRole('button', {
						name: '3 de abril de 2026: 5 unidades a $20.00, gastos $0.00. Cada uno costó $20.00.'
					})
					.element()
			)
		);
	});

	it('si la última compra se quita, el foco va al h1', async () => {
		const id = await crearMercancia(undefined, 'Sin compras', null);
		await registrarCompra(undefined, id, 5, 2000, [], abril);
		ruta.params.id = id;
		montar();

		await page
			.getByRole('button', {
				name: '3 de abril de 2026: 5 unidades a $20.00, gastos $0.00. Cada uno costó $20.00.'
			})
			.click();
		await page.getByRole('button', { name: /Quitar la compra del 3 de abril de 2026/ }).click();
		await page.getByRole('button', { name: M.comun.botonSiEliminar }).click();

		await esperar(async () =>
			expect(await listarComprasDeMercancia(undefined, id)).toHaveLength(0)
		);
		await esperar(() => expect(document.activeElement).toBe(document.querySelector('h1')));
	});

	it('pone el foco en el h1 cuando ya se leyó el nombre, sin decir Mercancía', async () => {
		ruta.params.id = await sembrar();
		montar();

		const titulo = page.getByRole('heading', { level: 1, name: 'Compras de Tuppers' });
		await expect.element(titulo).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
	});

	it('sin nombre no dibuja h1 y al llegar lo dibuja con el nombre y el foco', async () => {
		const id = await sembrar();
		demora.activa = true;
		ruta.params.id = id;
		montar();

		await expect.element(page.getByText(M.compras.cargando)).toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: M.comun.volverA('Mercancía') }))
			.toBeInTheDocument();
		expect(page.getByRole('heading').elements()).toEqual([]);
		await esperar(() => expect(demora.resolver).toBeTypeOf('function'));
		demora.resolver?.();
		demora.activa = false;

		const titulo = page.getByRole('heading', { level: 1, name: 'Compras de Tuppers' });
		await expect.element(titulo).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
	});

	it('muestra el texto de no encontrado cuando la mercancía no existe', async () => {
		ruta.params.id = 'inexistente';
		montar();

		const titulo = page.getByRole('heading', {
			level: 1,
			name: M.mercancias.noEncontradaTitulo
		});
		await expect.element(titulo).toBeInTheDocument();
		await expect.element(page.getByText(M.mercancias.noEncontradaTexto)).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
	});

	it('no tiene violaciones de accesibilidad', async () => {
		ruta.params.id = await sembrar();
		montar();
		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Compras de Tuppers' }))
			.toBeInTheDocument();

		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
