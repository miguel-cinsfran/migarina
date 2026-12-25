import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible, obtenerAvisoVisible } from '$lib/a11y/avisar.svelte';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import { sonido } from '$lib/sonido/sonido';
import Pagina from './+page.svelte';

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];

async function sembrar() {
	await db.open();
	await db.recetas.add({
		id: 'galletas',
		nombre: 'Galletas',
		piezas: 12,
		recargoPorciento: null,
		preparacion: '',
		creadoEn: 1
	});
	await db.mercancias.add({ id: 'tazas', nombre: 'Tazas', recargoPorciento: null, creadoEn: 1 });
}

function montar() {
	vistas.push(render(Pagina));
}

async function vender(cantidad: string, precio: string, productos = 'receta:galletas') {
	await page.getByRole('combobox', { name: M.pedidos.etiquetaProducto }).selectOptions(productos);
	await page.getByLabelText(M.pedidos.etiquetaCantidad).fill(cantidad);
	await page.getByLabelText(M.pedidos.etiquetaPrecioOpcional).fill(precio);
	await page.getByRole('button', { name: M.pedidos.anotarVenta }).click();
	await esperar(() =>
		expect((document.getElementById('producto-de-pedido') as HTMLSelectElement).value).toBe('')
	);
}

beforeEach(async () => {
	await sembrar();
});

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	for (const tabla of db.tables) {
		if (tabla.name !== 'ajustes') await tabla.clear();
	}
	limpiarAvisoVisible();
	vi.restoreAllMocks();
});

describe('pantalla de anotar venta', () => {
	it('muestra Volver a Inicio, el título y el formulario en ese orden, sin enlace todavía', async () => {
		montar();
		await expect
			.element(page.getByRole('button', { name: M.comun.volverA(M.barra.nombres.inicio) }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('heading', { level: 1, name: M.pedidos.anotarVenta }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('form', { name: M.pedidos.anotarVenta }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: M.pedidos.anotarVenta }))
			.toBeInTheDocument();
		expect(page.getByRole('link', { name: M.pedidos.verVentaAnotada }).query()).toBeNull();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('avisa una vez, suena cobro y deja los campos vacíos con el foco en Producto', async () => {
		const reproducir = vi.spyOn(sonido, 'reproducir');
		const antes = obtenerAvisoVisible()?.id ?? 0;
		montar();
		await vender('5', '35.00');

		await esperar(() =>
			expect(obtenerAvisoVisible()?.mensaje).toBe(M.pedidos.ventaAnotada(5, 'Galletas', '$175.00'))
		);
		expect((obtenerAvisoVisible()?.id ?? 0) - antes).toBe(1);
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('cobro');
		expect((document.getElementById('cantidad-de-pedido') as HTMLInputElement).value).toBe('');
		expect((document.getElementById('precio-de-pedido') as HTMLInputElement).value).toBe('');
		expect(document.activeElement).toBe(document.getElementById('producto-de-pedido'));
		const [pedido] = await db.pedidos.toArray();
		expect(pedido).toMatchObject({ estado: 'entregado', clienteId: null });
		await expect
			.element(page.getByRole('link', { name: M.pedidos.verVentaAnotada }))
			.toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('producto-de-pedido'));
	});

	it('dos ventas seguidas dejan dos pedidos y el enlace abre el último', async () => {
		montar();
		await vender('5', '35.00');
		const [primero] = await db.pedidos.toArray();
		await vender('3', '40.00');
		const pedidos = await db.pedidos.toArray();
		expect(pedidos).toHaveLength(2);
		const segundo = pedidos.find((pedido) => pedido.id !== primero.id);

		const enlace = page.getByRole('link', { name: M.pedidos.verVentaAnotada });
		await esperar(() =>
			expect(enlace.element().getAttribute('href')).toBe(`/pedidos/${segundo?.id}`)
		);
	});

	it('sin precio para una mercancía sin costo marca el precio y no guarda ningún pedido', async () => {
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar();
		await page
			.getByRole('combobox', { name: M.pedidos.etiquetaProducto })
			.selectOptions('mercancia:tazas');
		await page.getByLabelText(M.pedidos.etiquetaCantidad).fill('2');
		await page.getByRole('button', { name: M.pedidos.anotarVenta }).click();

		await expect.element(page.getByText(M.pedidos.errorPrecioRequerido)).toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('precio-de-pedido'));
		expect(reproducir).toHaveBeenCalledWith('error');
		expect(await db.pedidos.count()).toBe(0);
		expect(page.getByRole('link', { name: M.pedidos.verVentaAnotada }).query()).toBeNull();
	});

	it('si falla el guardado muestra el error, devuelve el foco y no deja un pedido a medias', async () => {
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar();
		await page
			.getByRole('combobox', { name: M.pedidos.etiquetaProducto })
			.selectOptions('receta:galletas');
		await page.getByLabelText(M.pedidos.etiquetaCantidad).fill('5');
		await page.getByLabelText(M.pedidos.etiquetaPrecioOpcional).fill('35.00');
		await db.recetas.clear();
		await page.getByRole('button', { name: M.pedidos.anotarVenta }).click();

		await expect.element(page.getByText(M.pedidos.errorAgregar)).toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('producto-de-pedido'));
		expect(reproducir).toHaveBeenCalledWith('error');
		expect(await db.pedidos.count()).toBe(0);
	});

	it('el enlace Ver la venta anotada reproduce abrir al abrirlo', async () => {
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar();
		await vender('5', '35.00');
		const enlace = page.getByRole('link', { name: M.pedidos.verVentaAnotada });
		await expect.element(enlace).toBeInTheDocument();
		reproducir.mockClear();
		const sinNavegar = (evento: Event) => evento.preventDefault();
		enlace.element().addEventListener('click', sinNavegar);
		await enlace.click();
		enlace.element().removeEventListener('click', sinNavegar);
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('abrir');
	});

	it('sin recetas ni mercancías muestra el texto del componente', async () => {
		await db.recetas.clear();
		await db.mercancias.clear();
		montar();
		await expect.element(page.getByText(M.pedidos.sinProductos)).toBeInTheDocument();
		expect(page.getByRole('button', { name: M.pedidos.anotarVenta }).query()).toBeNull();
	});
});
