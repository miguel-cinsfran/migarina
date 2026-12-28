import 'fake-indexeddb/auto';
import '../../../app.css';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible } from '$lib/a11y/avisar.svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import {
	crearMercancia,
	guardarPrecioDeMercancia,
	listarMercanciasConCosto,
	registrarCompra
} from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import VivoPrueba from '$lib/datos/vivo-prueba.svelte';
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
		obtenerMercancia: (base?: Parameters<typeof original.obtenerMercancia>[0], id?: string) => {
			if (!demora.activa) return original.obtenerMercancia(base, id!);
			return new Promise<Awaited<ReturnType<typeof original.obtenerMercancia>>>((resolver) => {
				demora.resolver = () => void original.obtenerMercancia(base, id!).then(resolver);
			});
		}
	};
});

const vistas: ReturnType<typeof render>[] = [];

function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
	return vista;
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await db.mercancias.clear();
	await db.compras.clear();
	await db.gastosDeCompra.clear();
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	demora.activa = false;
	demora.resolver = null;
	ruta.params.id = '';
});

describe('ficha de mercancía', () => {
	it('muestra el nombre, el resumen y el foco desde la memoria mientras llegan las compras', async () => {
		const id = await crearMercancia(undefined, 'Plato en vivo', null);
		await registrarCompra(undefined, id, 10, 1500, [{ concepto: 'Pasaje', montoCentavos: 2000 }]);
		ruta.params.id = id;
		vistas.push(render(VivoPrueba, { clave: 'mercancias', consulta: listarMercanciasConCosto }));
		await esperar(() =>
			expect(document.querySelector('[data-testid="valor"]')?.textContent).toContain(
				'Plato en vivo'
			)
		);

		demora.activa = true;
		montar();

		const titulo = page.getByRole('heading', { level: 1, name: 'Plato en vivo' });
		await expect.element(titulo).toBeInTheDocument();
		await esperar(() => expect(demora.resolver).toBeTypeOf('function'));
		await expect
			.element(page.getByText('10 unidades a $15.00, gastos $20.00. Cada uno cuesta $17.00.'))
			.toBeInTheDocument();
		await expect
			.element(page.getByText('Precio de venta por cada uno: $25.50'))
			.toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
		expect(page.getByRole('button', { name: 'Compras: 1 compra' }).elements()).toHaveLength(0);

		demora.resolver?.();
		demora.activa = false;

		await expect
			.element(page.getByRole('button', { name: 'Compras: 1 compra' }))
			.toBeInTheDocument();
		await expect
			.element(page.getByText('10 unidades a $15.00, gastos $20.00. Cada uno cuesta $17.00.'))
			.toBeInTheDocument();
		expect(document.activeElement).toBe(titulo.element());
	});

	it('no vuelve al h1 al llegar la carga propia si el foco ya se movió', async () => {
		const id = await crearMercancia(undefined, 'Plato con foco', null);
		ruta.params.id = id;
		vistas.push(render(VivoPrueba, { clave: 'mercancias', consulta: listarMercanciasConCosto }));
		await esperar(() =>
			expect(document.querySelector('[data-testid="valor"]')?.textContent).toContain(
				'Plato con foco'
			)
		);

		demora.activa = true;
		montar();

		const titulo = page.getByRole('heading', { level: 1, name: 'Plato con foco' });
		await expect.element(titulo).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
		await esperar(() => expect(demora.resolver).toBeTypeOf('function'));

		const boton = page.getByRole('button', { name: M.mercancias.anotarCompra }).element();
		boton.focus();

		demora.resolver?.();
		demora.activa = false;

		await expect
			.element(page.getByRole('button', { name: 'Compras: Ninguna' }))
			.toBeInTheDocument();
		expect(document.activeElement).toBe(boton);
	});

	it('abre el formulario enfocando la cantidad y ocultando el botón, y al cancelar devuelve el foco', async () => {
		ruta.params.id = await crearMercancia(undefined, 'Plato', null);
		montar();
		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Plato' }))
			.toBeInTheDocument();

		await page.getByRole('button', { name: M.mercancias.anotarCompra }).click();
		await expect
			.element(page.getByRole('button', { name: M.mercancias.botonGuardarCompra }))
			.toBeInTheDocument();
		expect(document.activeElement).toBe(
			document.getElementById(`compra-${ruta.params.id}-cantidad`)
		);
		await expect
			.element(page.getByRole('textbox', { name: M.mercancias.etiquetaCantidad }))
			.toBeInTheDocument();
		expect(page.getByRole('button', { name: M.mercancias.anotarCompra }).elements()).toHaveLength(
			0
		);

		await page.getByRole('button', { name: M.comun.botonCancelar }).click();
		await expect
			.element(page.getByRole('button', { name: M.comun.botonCancelar }))
			.not.toBeInTheDocument();
		expect(document.activeElement).toBe(
			page.getByRole('button', { name: M.mercancias.anotarCompra }).element()
		);
	});

	it('destaca el precio de venta y muestra la ganancia sin repetir el precio en la frase', async () => {
		ruta.params.id = await crearMercancia(undefined, 'Plato', null);
		await registrarCompra(undefined, ruta.params.id, 10, 1500, [
			{ concepto: 'Pasaje', montoCentavos: 2000 }
		]);
		montar();

		const frase = page.getByText('10 unidades a $15.00, gastos $20.00. Cada uno cuesta $17.00.');
		const precio = page.getByText('Precio de venta por cada uno: $25.50');
		const ganancia = page.getByText('Ganas $8.50, el 33 por ciento del precio.');
		await expect.element(frase).toBeInTheDocument();
		await expect.element(precio).toBeInTheDocument();
		await expect.element(ganancia).toBeInTheDocument();
		expect(page.getByText(/se vende a/).elements()).toHaveLength(0);

		const nodoFrase = frase.element();
		const nodoPrecio = precio.element();
		const nodoGanancia = ganancia.element();
		const boton = page.getByRole('button', { name: M.mercancias.anotarCompra }).element();
		expect(nodoFrase.compareDocumentPosition(nodoPrecio) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING
		);
		expect(
			nodoPrecio.compareDocumentPosition(nodoGanancia) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
		expect(nodoGanancia.compareDocumentPosition(boton) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING
		);
	});

	it('agrupa el precio destacado y la ganancia en un contenedor distinto del de la frase de costo', async () => {
		ruta.params.id = await crearMercancia(undefined, 'Plato', null);
		await registrarCompra(undefined, ruta.params.id, 10, 1500, [
			{ concepto: 'Pasaje', montoCentavos: 2000 }
		]);
		montar();

		const frase = page.getByText('10 unidades a $15.00, gastos $20.00. Cada uno cuesta $17.00.');
		const precio = page.getByText('Precio de venta por cada uno: $25.50');
		const ganancia = page.getByText('Ganas $8.50, el 33 por ciento del precio.');
		await expect.element(frase).toBeInTheDocument();
		await expect.element(precio).toBeInTheDocument();
		await expect.element(ganancia).toBeInTheDocument();

		const nodoPrecio = precio.element().closest('p.precio-destacado')!;
		expect(nodoPrecio.parentElement).toBe(ganancia.element().parentElement);
		expect(nodoPrecio.parentElement).not.toBe(frase.element().parentElement);
	});

	it('muestra el precio, la ganancia, el detalle de la última compra y la fila Compras', async () => {
		ruta.params.id = await crearMercancia(undefined, 'Tuppers', null);
		const fechaVieja = new Date(2026, 3, 3, 12, 0, 0).getTime();
		await registrarCompra(undefined, ruta.params.id, 10, 1500, [], fechaVieja);
		await registrarCompra(undefined, ruta.params.id, 20, 1000, [
			{ concepto: 'Gasolina', montoCentavos: 1000 }
		]);
		montar();

		await expect
			.element(page.getByText('Precio de venta por cada uno: $16.00'))
			.toBeInTheDocument();
		await expect
			.element(page.getByText('Ganas $5.50, el 34 por ciento del precio.'))
			.toBeInTheDocument();
		await expect
			.element(page.getByText('20 unidades a $10.00, gastos $10.00. Cada uno cuesta $10.50.'))
			.toBeInTheDocument();
		expect(
			page.getByText('10 unidades a $15.00, gastos $0.00. Cada uno cuesta $15.00.').elements()
		).toEqual([]);

		const fila = page.getByRole('button', { name: 'Compras: 2 compras' });
		await expect.element(fila).toBeInTheDocument();
		expect(fila.element().getAttribute('data-abre')).toBe(`/mercancias/${ruta.params.id}/compras`);
		const anotar = page.getByRole('button', { name: M.mercancias.anotarCompra }).element();
		const editar = page.getByRole('link', { name: M.mercancias.botonEditarDatos }).element();
		const borrar = page.getByRole('button', { name: M.mercancias.eliminarEtiqueta }).element();
		expect(anotar.compareDocumentPosition(fila.element()) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING
		);
		expect(fila.element().compareDocumentPosition(editar) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING
		);
		expect(editar.compareDocumentPosition(borrar) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING
		);
	});

	it('muestra la fila Precio de venta encima de Compras y abre la pantalla del precio', async () => {
		ruta.params.id = await crearMercancia(undefined, 'Platos', null);
		montar();

		const fila = page.getByRole('button', {
			name: M.ajustes.nombreDeFila(M.comun.etiquetaPrecioDeVenta, M.comun.valorFilaConRecargo(null))
		});
		await expect.element(fila).toBeInTheDocument();
		expect(fila.element().getAttribute('data-abre')).toBe(`/mercancias/${ruta.params.id}/precio`);
		const compras = page.getByRole('button', { name: 'Compras: Ninguna' }).element();
		expect(fila.element().compareDocumentPosition(compras) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING
		);
	});

	it('muestra el precio fijo de una mercancía sin compras y no muestra ganancia', async () => {
		ruta.params.id = await crearMercancia(undefined, 'Platos fijos', null);
		await guardarPrecioDeMercancia(undefined, ruta.params.id, {
			recargoPorciento: null,
			precioFijoCentavos: 3500
		});
		montar();

		await expect
			.element(page.getByText('Precio de venta por cada uno: $35.00'))
			.toBeInTheDocument();
		await expect
			.element(
				page.getByRole('button', {
					name: M.ajustes.nombreDeFila(
						M.comun.etiquetaPrecioDeVenta,
						M.comun.valorFilaPrecioFijo('$35.00')
					)
				})
			)
			.toBeInTheDocument();
		expect(document.body.textContent).not.toContain('Ganas');
		await expect
			.element(page.getByRole('button', { name: 'Compras: Ninguna' }))
			.toBeInTheDocument();
	});

	it('deja el botón de borrar a 1,75rem de lo que tiene encima', async () => {
		ruta.params.id = await crearMercancia(undefined, 'Plato', null);
		montar();
		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Plato' }))
			.toBeInTheDocument();

		const eliminar = document.querySelector('.pantalla > .eliminar') as HTMLElement;
		const anterior = eliminar.previousElementSibling as HTMLElement;
		const distancia =
			eliminar.getBoundingClientRect().top - anterior.getBoundingClientRect().bottom;
		const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
		expect(distancia).toBeCloseTo(1.75 * rem, 0);
	});
});
