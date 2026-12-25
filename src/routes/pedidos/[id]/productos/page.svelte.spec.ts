import 'fake-indexeddb/auto';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import { limpiarAvisoVisible, obtenerAvisoVisible } from '$lib/a11y/avisar.svelte';
import {
	agregarLinea,
	agregarLineaDePedido,
	agregarPresentacion,
	crearIngrediente,
	crearMercancia,
	crearPedido,
	crearReceta,
	listarPedidos
} from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { pedidosPorCobrar } from '$lib/dominio/pedidos';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import Pagina from './+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' } }));
vi.mock('$app/state', () => ({ page: ruta }));

const vistas: ReturnType<typeof render>[] = [];

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await db.pedidos.clear();
	await db.clientes.clear();
	await db.lineasDePedido.clear();
	resetearSupresionAnuncioDeRuta();
	limpiarAvisoVisible();
	ruta.params.id = '';
});

describe('productos de un pedido entregado', () => {
	it('cambia una cantidad sin tocar el estado, la fecha ni el adelanto', async () => {
		const entregadoEn = new Date(2026, 11, 20, 12).getTime();
		const pedidoId = await crearPedido(undefined, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 1000,
			notas: ''
		});
		await db.lineasDePedido.add({
			id: 'linea-1',
			pedidoId,
			tipo: 'receta',
			refId: 'galletas',
			nombre: 'Galletas',
			cantidad: 1,
			precioUnitarioCentavos: 1000,
			costoUnitarioCc: 0,
			creadoEn: 1
		});
		await db.pedidos.update(pedidoId, { estado: 'entregado', entregadoEn });
		ruta.params.id = pedidoId;
		vistas.push(render(Pagina));

		await page
			.getByRole('button', { name: M.pedidos.linea(1, 'Galletas', '$10.00', '$10.00') })
			.click();
		await page.getByLabelText(M.pedidos.etiquetaCantidad).fill('3');
		await page.getByRole('button', { name: M.pedidos.botonGuardar }).click();
		await expect.poll(async () => (await db.lineasDePedido.get('linea-1'))?.cantidad ?? 0).toBe(3);
		expect(await db.pedidos.get(pedidoId)).toMatchObject({
			estado: 'entregado',
			entregadoEn,
			pagos: [expect.objectContaining({ montoCentavos: 1000 })]
		});
		const listados = await listarPedidos();
		expect(pedidosPorCobrar(listados).map((pedido) => pedido.id)).toEqual([pedidoId]);
	});
});

describe('agregar productos al pedido', () => {
	async function sembrarReceta(): Promise<string> {
		const harina = await crearIngrediente(undefined, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 10000
		});
		const receta = await crearReceta(undefined, {
			nombre: 'Galletas',
			piezas: 10,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(undefined, receta, harina, 1000, 'g');
		return receta;
	}

	it('suma el mismo producto a su renglón, avisa y devuelve el foco al producto', async () => {
		const receta = await sembrarReceta();
		const pedidoId = await crearPedido(undefined, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		await agregarLineaDePedido(undefined, pedidoId, {
			tipo: 'receta',
			refId: receta,
			cantidad: 10
		});
		const linea = (await db.lineasDePedido.where('pedidoId').equals(pedidoId).toArray())[0];
		ruta.params.id = pedidoId;
		vistas.push(render(Pagina));

		await page
			.getByRole('combobox', { name: M.pedidos.etiquetaProducto })
			.selectOptions(`receta:${receta}`);
		await page.getByLabelText(M.pedidos.etiquetaCantidad).fill('8');
		await page.getByRole('button', { name: M.pedidos.botonAgregar }).click();

		await esperar(() =>
			expect(obtenerAvisoVisible()?.mensaje).toBe('Ahora son 18 Galletas. Total $270.00.')
		);
		expect(await db.lineasDePedido.count()).toBe(1);
		expect((await db.lineasDePedido.get(linea.id))?.cantidad).toBe(18);
		expect((document.getElementById('producto-de-pedido') as HTMLSelectElement).value).toBe('');
		expect(document.activeElement).toBe(document.getElementById('producto-de-pedido'));
	});

	it('vende una mercancía sin costo con el precio escrito sin errores internos', async () => {
		const taza = await crearMercancia(undefined, 'Taza', null);
		const pedidoId = await crearPedido(undefined, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		ruta.params.id = pedidoId;
		vistas.push(render(Pagina));

		await page
			.getByRole('combobox', { name: M.pedidos.etiquetaProducto })
			.selectOptions(`mercancia:${taza}`);
		await page.getByLabelText(M.pedidos.etiquetaCantidad).fill('2');
		await page.getByRole('button', { name: M.pedidos.botonAgregar }).click();
		await expect.element(page.getByText('Escribe el precio')).toBeInTheDocument();

		await page.getByLabelText(M.pedidos.etiquetaPrecioOpcional).fill('50');
		await page.getByRole('button', { name: M.pedidos.botonAgregar }).click();

		await esperar(() =>
			expect(obtenerAvisoVisible()?.mensaje).toBe('Se agregó 2 Taza. Total $100.00.')
		);
		expect(await db.lineasDePedido.toArray()).toMatchObject([
			{ nombre: 'Taza', cantidad: 2, precioUnitarioCentavos: 5000, costoUnitarioCc: null }
		]);
		expect(document.body.textContent).not.toContain('No existe');
		expect(document.activeElement).toBe(document.getElementById('producto-de-pedido'));
	});

	it('elige una presentación como producto más, con su precio y su nombre al anunciar', async () => {
		const harina = await crearIngrediente(undefined, {
			nombre: 'Harina de docena',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 10000
		});
		const receta = await crearReceta(undefined, {
			nombre: 'Galletas de docena',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(undefined, receta, harina, 1000, 'g');
		const docena = await agregarPresentacion(undefined, receta, 'Docena', 12, 38000);
		const pedidoId = await crearPedido(undefined, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		ruta.params.id = pedidoId;
		vistas.push(render(Pagina));

		await page
			.getByRole('combobox', { name: M.pedidos.etiquetaProducto })
			.selectOptions(`receta:${receta}:${docena}`);
		await page.getByLabelText(M.pedidos.etiquetaCantidad).fill('2');
		await page.getByRole('button', { name: M.pedidos.botonAgregar }).click();

		await esperar(() =>
			expect(obtenerAvisoVisible()?.mensaje).toBe(
				'Se agregó 2 Galletas de docena, Docena. Total $760.00.'
			)
		);
		expect(await db.lineasDePedido.toArray()).toMatchObject([
			{
				nombre: 'Galletas de docena',
				cantidad: 2,
				precioUnitarioCentavos: 38000,
				presentacion: { id: docena, nombre: 'Docena', piezas: 12 }
			}
		]);
	});

	it('avisa el total con el envío al agregar productos', async () => {
		await db.mercancias.clear();
		const taza = await crearMercancia(undefined, 'Taza', null);
		const pedidoId = await crearPedido(undefined, {
			clienteId: null,
			fechaEntrega: '',
			envioCentavos: 4000,
			adelantoCentavos: 0,
			notas: ''
		});
		ruta.params.id = pedidoId;
		vistas.push(render(Pagina));

		await page
			.getByRole('combobox', { name: M.pedidos.etiquetaProducto })
			.selectOptions(`mercancia:${taza}`);
		await page.getByLabelText(M.pedidos.etiquetaCantidad).fill('2');
		await page.getByLabelText(M.pedidos.etiquetaPrecioOpcional).fill('50');
		await page.getByRole('button', { name: M.pedidos.botonAgregar }).click();

		await esperar(() =>
			expect(obtenerAvisoVisible()?.mensaje).toBe('Se agregó 2 Taza. Total $140.00.')
		);
	});
});
