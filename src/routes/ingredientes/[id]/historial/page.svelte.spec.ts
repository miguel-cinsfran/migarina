import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible, obtenerAvisoVisible } from '$lib/a11y/avisar.svelte';
import { prepararLlegada, resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import {
	anotarPrecio,
	crearIngrediente,
	historialDePrecios,
	listarIngredientes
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
		listarIngredientes: (base?: Parameters<typeof original.listarIngredientes>[0]) => {
			if (!demora.activa) return original.listarIngredientes(base);
			return new Promise<Awaited<ReturnType<typeof original.listarIngredientes>>>((resolver) => {
				demora.resolver = () => void original.listarIngredientes(base).then(resolver);
			});
		}
	};
});

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];

const marzo = new Date(2026, 2, 1, 12, 0, 0).getTime();
const abril = new Date(2026, 3, 3, 12, 0, 0).getTime();
const mayo = new Date(2026, 4, 3, 12, 0, 0).getTime();

function montar() {
	vistas.push(render(Pagina));
}

async function sembrar(): Promise<string> {
	const id = await crearIngrediente(undefined, {
		nombre: 'Harina',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 2000,
		creadoEn: marzo
	});
	await anotarPrecio(undefined, id, 2500, 1000, abril);
	await anotarPrecio(undefined, id, 3000, 500, mayo);
	return id;
}

beforeEach(() => {
	sonido.habilitar(true);
});

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await db.ingredientes.clear();
	await db.cambiosDePrecio.clear();
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	prepararLlegada(null);
	vi.restoreAllMocks();
	demora.activa = false;
	demora.resolver = null;
	ruta.params.id = '';
});

describe('historial de precios', () => {
	it('muestra el h1 y cada precio como botón contraído, del más reciente al más viejo', async () => {
		ruta.params.id = await sembrar();
		montar();

		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Precios de Harina' }))
			.toBeInTheDocument();
		const filas = await page.getByRole('button', { expanded: false }).all();
		expect(filas.map((fila) => fila.element().getAttribute('aria-label'))).toEqual([
			'3 de mayo de 2026: $30.00 por 500 gramos',
			'3 de abril de 2026: $25.00 por 1 kilo',
			'1 de marzo de 2026: $20.00 por 1 kilo'
		]);
		const primera = filas[0].element();
		expect(primera.querySelector('.principal')?.textContent).toBe('3 de mayo de 2026');
		expect(primera.querySelector('.importe')?.textContent).toBe('$30.00');
		expect(primera.querySelector('.nota')?.textContent).toBe('por 500 gramos');
	});

	it('abre un precio con los valores con que empieza y lo corrige sin cambiar su fecha', async () => {
		const id = await sembrar();
		ruta.params.id = id;
		montar();

		const fila = page.getByRole('button', { name: '3 de abril de 2026: $25.00 por 1 kilo' });
		await expect.element(fila).toBeInTheDocument();
		const reproducir = vi.spyOn(sonido, 'reproducir');
		await fila.click();

		await expect.element(page.getByLabelText(M.ingredientes.etiquetaPrecio)).toHaveValue('25');
		await expect
			.element(page.getByLabelText(M.ingredientes.etiquetaCantidad('gramos')))
			.toHaveValue('1000');

		await page.getByLabelText(M.ingredientes.etiquetaPrecio).fill('26');
		await page.getByRole('button', { name: M.ingredientes.botonGuardarPrecio }).click();

		await esperar(() => expect(obtenerAvisoVisible()?.mensaje).toBe('Precio corregido.'));
		expect(reproducir).toHaveBeenCalledWith('guardado');
		const historial = await historialDePrecios(undefined, id);
		expect(historial.find((cambio) => cambio.fecha === abril)?.precioCentavos).toBe(2600);
		expect((await listarIngredientes(undefined))[0].precioCentavos).toBe(3000);
		await expect
			.element(page.getByRole('button', { name: '3 de abril de 2026: $26.00 por 1 kilo' }))
			.toBeInTheDocument();
	});

	it('quitar el precio más reciente pregunta, deja al ingrediente con el anterior y mueve el foco', async () => {
		const id = await sembrar();
		ruta.params.id = id;
		montar();

		const reciente = page.getByRole('button', { name: '3 de mayo de 2026: $30.00 por 500 gramos' });
		const reproducir = vi.spyOn(sonido, 'reproducir');
		await reciente.click();
		await page.getByRole('button', { name: 'Quitar el precio del 3 de mayo de 2026' }).click();
		await expect
			.element(page.getByText('¿Quitar el precio del 3 de mayo de 2026?', { exact: false }))
			.toBeInTheDocument();
		expect(await historialDePrecios(undefined, id)).toHaveLength(3);

		await page.getByRole('button', { name: M.comun.botonSiEliminar }).click();

		await esperar(() => expect(obtenerAvisoVisible()?.mensaje).toBe('Precio quitado.'));
		expect(reproducir).toHaveBeenCalledWith('quitado');
		expect((await listarIngredientes(undefined))[0].precioCentavos).toBe(2500);
		expect((await listarIngredientes(undefined))[0].cantidadBase).toBe(1000);
		await esperar(() =>
			expect(document.activeElement).toBe(
				page.getByRole('button', { name: '3 de abril de 2026: $25.00 por 1 kilo' }).element()
			)
		);
	});

	it('quitar un precio viejo no cambia el precio actual', async () => {
		const id = await sembrar();
		ruta.params.id = id;
		montar();

		await page.getByRole('button', { name: '3 de abril de 2026: $25.00 por 1 kilo' }).click();
		await page.getByRole('button', { name: 'Quitar el precio del 3 de abril de 2026' }).click();
		await page.getByRole('button', { name: M.comun.botonSiEliminar }).click();

		await esperar(async () => expect(await historialDePrecios(undefined, id)).toHaveLength(2));
		expect((await listarIngredientes(undefined))[0].precioCentavos).toBe(3000);
	});

	it('con un solo precio no aparece Quitar', async () => {
		ruta.params.id = await crearIngrediente(undefined, {
			nombre: 'Sal',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 1500,
			creadoEn: marzo
		});
		montar();

		await page.getByRole('button', { name: '1 de marzo de 2026: $15.00 por 1 kilo' }).click();
		expect(page.getByRole('button', { name: M.comun.botonQuitar }).elements()).toEqual([]);
		expect(page.getByRole('button', { name: /Quitar el precio/ }).elements()).toEqual([]);
	});

	it('pone el foco en el h1 cuando ya se leyó el nombre, sin decir Ingrediente', async () => {
		ruta.params.id = await sembrar();
		montar();

		const titulo = page.getByRole('heading', { level: 1, name: 'Precios de Harina' });
		await expect.element(titulo).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
	});

	it('sin nombre no dibuja h1 y al llegar lo dibuja con el nombre y el foco', async () => {
		const id = await sembrar();
		demora.activa = true;
		ruta.params.id = id;
		montar();

		await expect.element(page.getByText(M.ingredientes.historialCargando)).toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: M.comun.volverA('Ingrediente') }))
			.toBeInTheDocument();
		expect(page.getByRole('heading').elements()).toEqual([]);
		await esperar(() => expect(demora.resolver).toBeTypeOf('function'));
		demora.resolver?.();
		demora.activa = false;

		const titulo = page.getByRole('heading', { level: 1, name: 'Precios de Harina' });
		await expect.element(titulo).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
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

	it('no tiene violaciones de accesibilidad', async () => {
		ruta.params.id = await sembrar();
		montar();
		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Precios de Harina' }))
			.toBeInTheDocument();

		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
