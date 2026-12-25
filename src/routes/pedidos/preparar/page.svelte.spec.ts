import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import Pagina from './+page.svelte';

const ir = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock('$app/navigation', () => ({ goto: ir }));

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];
const HOY = new Date(2026, 8, 10, 12).getTime();

function sembrarReceta(id: string, nombre: string, piezas: number) {
	return db.recetas.add({
		id,
		nombre,
		piezas,
		recargoPorciento: null,
		preparacion: '',
		creadoEn: 1
	});
}

function sembrarPedido(
	id: string,
	fechaEntrega: string,
	lineas: { tipo: 'receta' | 'mercancia'; refId: string; nombre: string; cantidad: number }[]
) {
	return db.pedidos
		.add({
			id,
			clienteId: null,
			fechaEntrega,
			horaEntrega: '',
			lugarEntrega: '',
			envioCentavos: 0,
			pagos: [],
			notas: '',
			estado: 'pendiente',
			creadoEn: 1,
			entregadoEn: null
		})
		.then(async () => {
			for (const [indice, linea] of lineas.entries()) {
				await db.lineasDePedido.add({
					id: `${id}-${indice}`,
					pedidoId: id,
					tipo: linea.tipo,
					refId: linea.refId,
					nombre: linea.nombre,
					cantidad: linea.cantidad,
					precioUnitarioCentavos: 1000,
					costoUnitarioCc: null,
					creadoEn: 1
				});
			}
		});
}

function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
	return vista;
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await Promise.all([
		db.pedidos.clear(),
		db.lineasDePedido.clear(),
		db.recetas.clear(),
		db.mercancias.clear()
	]);
	vi.clearAllTimers();
	vi.useRealTimers();
	ir.mockClear();
});

describe('qué preparar', () => {
	it('agrupa por día en orden y pone un encabezado y una lista por grupo', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(HOY);
		await sembrarReceta('r1', 'Galletas', 12);
		await sembrarPedido('p1', '2026-09-14', [
			{ tipo: 'receta', refId: 'r1', nombre: 'Galletas', cantidad: 12 }
		]);
		await sembrarPedido('p2', '', [
			{ tipo: 'receta', refId: 'r1', nombre: 'Galletas', cantidad: 12 }
		]);
		await sembrarPedido('p3', '2026-09-11', [
			{ tipo: 'receta', refId: 'r1', nombre: 'Galletas', cantidad: 12 }
		]);
		await sembrarPedido('p4', '2026-09-10', [
			{ tipo: 'receta', refId: 'r1', nombre: 'Galletas', cantidad: 12 }
		]);
		await sembrarPedido('p5', '2026-09-08', [
			{ tipo: 'receta', refId: 'r1', nombre: 'Galletas', cantidad: 12 }
		]);
		montar();

		await esperar(() => expect(document.querySelectorAll('h2')).toHaveLength(5));
		expect([...document.querySelectorAll('h2')].map((h2) => h2.textContent)).toEqual([
			'Atrasado',
			'Hoy',
			'Mañana',
			'Lunes 14 de septiembre',
			'Sin fecha'
		]);
		expect(document.querySelectorAll('ul.bloque')).toHaveLength(5);
		await expect
			.element(page.getByRole('button', { name: M.comun.volverA(M.barra.nombres.pedidos) }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('heading', { level: 1, name: M.preparar.titulo }))
			.toBeInTheDocument();
	});

	it('cada receta dice piezas y tandas, y al tocarla abre Cocinar con esas tandas', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(HOY);
		await sembrarReceta('r1', 'Galletas', 12);
		await sembrarPedido('p1', '2026-09-11', [
			{ tipo: 'receta', refId: 'r1', nombre: 'Galletas', cantidad: 10 }
		]);
		await sembrarPedido('p2', '2026-09-11', [
			{ tipo: 'receta', refId: 'r1', nombre: 'Galletas', cantidad: 14 }
		]);
		await sembrarPedido('p3', '2026-09-12', [
			{ tipo: 'receta', refId: 'r1', nombre: 'Galletas', cantidad: 6 }
		]);
		await sembrarPedido('p4', '2026-09-13', [
			{ tipo: 'receta', refId: 'r1', nombre: 'Galletas', cantidad: 30 }
		]);
		montar();

		const filas = page.getByRole('button', { name: /Galletas/u });
		await esperar(() => expect(filas.elements()).toHaveLength(3));
		expect(filas.elements().map((fila) => fila.getAttribute('aria-label'))).toEqual([
			'24 Galletas: 2 tandas de 12',
			'6 Galletas: media tanda de 12',
			'30 Galletas: 2 tandas y media de 12'
		]);
		expect(filas.elements().map((fila) => fila.getAttribute('data-abre'))).toEqual([
			'/recetas/r1/cocinar?tandas=2',
			'/recetas/r1/cocinar?tandas=0.5',
			'/recetas/r1/cocinar?tandas=2.5'
		]);
		await filas.first().click();
		expect(ir).toHaveBeenCalledWith('/recetas/r1/cocinar?tandas=2');
	});

	it('muestra las mercancías en su día sin botón y con el mismo aspecto', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(HOY);
		await sembrarReceta('r1', 'Galletas', 12);
		await sembrarPedido('p1', '2026-09-10', [
			{ tipo: 'receta', refId: 'r1', nombre: 'Galletas', cantidad: 12 },
			{ tipo: 'mercancia', refId: 'm1', nombre: 'Tuppers', cantidad: 2 }
		]);
		montar();

		await esperar(() => expect(document.querySelectorAll('ul.bloque li')).toHaveLength(2));
		const renglones = [...document.querySelectorAll('ul.bloque li')];
		expect(renglones[0].querySelector('button')?.getAttribute('aria-label')).toBe(
			'12 Galletas: 1 tanda de 12'
		);
		expect(renglones[1].querySelector('button')).toBeNull();
		expect(renglones[1].textContent).toBe('2 Tuppers');
		expect(getComputedStyle(renglones[1].firstElementChild as HTMLElement).minHeight).toBe('56px');
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('dice que no hay nada cuando no hay pedidos con productos', async () => {
		montar();

		await expect.element(page.getByText(M.preparar.vacio, { exact: true })).toBeInTheDocument();
		expect(document.querySelectorAll('ul.bloque')).toHaveLength(0);
	});
});
