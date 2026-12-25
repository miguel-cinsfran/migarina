import 'fake-indexeddb/auto';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import { crearPedido, guardarAjustes } from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import Pagina from './+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' } }));
vi.mock('$app/state', () => ({ page: ruta }));
vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

const vistas: ReturnType<typeof render>[] = [];

function montar() {
	vistas.push(render(Pagina));
}

async function sembrar(sinLineas: boolean): Promise<string> {
	const id = await crearPedido(undefined, {
		clienteId: null,
		fechaEntrega: '',
		horaEntrega: '',
		lugarEntrega: '',
		envioCentavos: 0,
		adelantoCentavos: 0,
		notas: ''
	});
	if (!sinLineas)
		await db.lineasDePedido.add({
			id: `linea-${id}`,
			pedidoId: id,
			tipo: 'receta',
			refId: 'galletas',
			nombre: 'Galletas',
			cantidad: 2,
			precioUnitarioCentavos: 1000,
			costoUnitarioCc: null,
			creadoEn: 1
		});
	return id;
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await Promise.all([
		db.pedidos.clear(),
		db.lineasDePedido.clear(),
		db.clientes.clear(),
		db.ingredientes.clear(),
		db.cambiosDePrecio.clear(),
		db.recetas.clear(),
		db.lineasDeReceta.clear()
	]);
	await guardarAjustes(db, { negocio: undefined });
	resetearSupresionAnuncioDeRuta();
	ruta.params.id = '';
});

describe('enlaces a los productos del pedido', () => {
	it('sin productos ofrece una sola vez Elegir productos y nunca Editar productos', async () => {
		ruta.params.id = await sembrar(true);
		montar();

		await expect
			.element(page.getByRole('heading', { level: 2, name: M.pedidos.accionesTitulo }))
			.toBeInTheDocument();
		const enlaces = await page.getByRole('link', { name: M.pedidos.botonElegirProductos }).all();
		expect(enlaces).toHaveLength(1);
		expect(enlaces[0].element().getAttribute('href')).toBe(`/pedidos/${ruta.params.id}/productos`);
		expect(
			[...document.querySelectorAll('a[href$="/productos"]')].map((a) => a.textContent?.trim())
		).toEqual([M.pedidos.botonElegirProductos]);
		expect(page.getByRole('link', { name: M.pedidos.botonEditarProductos }).elements()).toEqual([]);
	});

	it('con productos ofrece Editar productos una sola vez', async () => {
		ruta.params.id = await sembrar(false);
		montar();

		const editar = page.getByRole('link', { name: M.pedidos.botonEditarProductos, exact: true });
		await expect.element(editar).toHaveAttribute('href', `/pedidos/${ruta.params.id}/productos`);
		expect([...document.querySelectorAll('a[href$="/productos"]')]).toHaveLength(1);
		expect(page.getByRole('link', { name: M.pedidos.botonElegirProductos }).elements()).toEqual([]);
	});
});
