import '../../../app.css';
import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import Pagina from './+page.svelte';

const ruta = vi.hoisted(() => ({ params: { mes: '' } }));
vi.mock('$app/state', () => ({ page: ruta }));

const demora = vi.hoisted(() => ({ activa: false, resolver: null as (() => void) | null }));
vi.mock('$lib/datos/consultas', async (importOriginal) => {
	const original = await importOriginal<typeof import('$lib/datos/consultas')>();
	return {
		...original,
		consultarVentasDelMes: (
			base?: Parameters<typeof original.consultarVentasDelMes>[0],
			mes?: string
		) => {
			if (!demora.activa) return original.consultarVentasDelMes(base, mes!);
			return new Promise<Awaited<ReturnType<typeof original.consultarVentasDelMes>>>((resolver) => {
				demora.resolver = () => void original.consultarVentasDelMes(base, mes!).then(resolver);
			});
		}
	};
});

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];

type LineaSembrada = {
	refId: string;
	nombre: string;
	cantidad: number;
	precioUnitarioCentavos: number;
	costoUnitarioCc: number | null;
	tipo?: 'receta' | 'mercancia';
};

type PedidoSembrado = {
	id: string;
	entregadoEn: number;
	lineas: LineaSembrada[];
};

async function sembrar(datos: PedidoSembrado[]) {
	await db.open();
	await db.pedidos.bulkAdd(
		datos.map((dato) => ({
			id: dato.id,
			clienteId: null,
			fechaEntrega: '',
			horaEntrega: '',
			lugarEntrega: '',
			envioCentavos: 0,
			pagos: [],
			notas: '',
			estado: 'entregado' as const,
			creadoEn: 1,
			entregadoEn: dato.entregadoEn
		}))
	);
	await db.lineasDePedido.bulkAdd(
		datos.flatMap((dato) =>
			dato.lineas.map((linea, indice) => ({
				id: `${dato.id}-${indice}`,
				pedidoId: dato.id,
				tipo: (linea.tipo ?? 'receta') as 'receta' | 'mercancia',
				refId: linea.refId,
				nombre: linea.nombre,
				cantidad: linea.cantidad,
				precioUnitarioCentavos: linea.precioUnitarioCentavos,
				costoUnitarioCc: linea.costoUnitarioCc,
				creadoEn: 1
			}))
		)
	);
}

function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
	return vista;
}

function legible(elemento: Element): string {
	const recorrido = document.createTreeWalker(elemento, NodeFilter.SHOW_TEXT);
	const nodos: string[] = [];
	for (let nodo = recorrido.nextNode(); nodo; nodo = recorrido.nextNode()) {
		if (nodo.parentElement?.closest('[aria-hidden="true"]')) continue;
		if (nodo.textContent?.trim()) nodos.push(nodo.textContent.trim());
	}
	return nodos.join(' ');
}

function parrafos(): string[] {
	return [...document.querySelectorAll('.pantalla > p')].map((parrafo) => legible(parrafo));
}

function productos(): string[] {
	return [...document.querySelectorAll('ul.bloque li')].map((elemento) => legible(elemento));
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await Promise.all([db.pedidos.clear(), db.lineasDePedido.clear()]);
	ruta.params.mes = '';
	demora.activa = false;
	demora.resolver = null;
	if (vi.isFakeTimers()) vi.useRealTimers();
});

function comprobarBloque(bloque: HTMLElement, frase: HTMLElement) {
	const rectBloque = bloque.getBoundingClientRect();
	const rectFrase = frase.getBoundingClientRect();
	for (const propiedad of ['left', 'top', 'width', 'height'] as const) {
		expect(rectFrase[propiedad]).toBeCloseTo(rectBloque[propiedad], 1);
	}
	const margen = 6;
	const puntos: [number, number][] = [
		[rectBloque.left + rectBloque.width / 2, rectBloque.top + rectBloque.height / 2],
		[rectBloque.left + margen, rectBloque.top + margen],
		[rectBloque.right - margen, rectBloque.top + margen],
		[rectBloque.left + margen, rectBloque.bottom - margen],
		[rectBloque.right - margen, rectBloque.bottom - margen]
	];
	for (const [x, y] of puntos) {
		expect(document.elementFromPoint(x, y)).toBe(frase);
	}
}

describe('pantalla de un mes de ventas', () => {
	it('muestra totales y productos ordenados por ganancia, con los sin costo al final', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 20, 12));
		await sembrar([
			{
				id: 'v1',
				entregadoEn: new Date(2026, 10, 3, 12).getTime(),
				lineas: [
					{
						refId: 'galletas',
						nombre: 'Galletas viejas',
						cantidad: 24,
						precioUnitarioCentavos: 3500,
						costoUnitarioCc: 225000
					},
					{
						refId: 'tazas',
						nombre: 'Tazas',
						cantidad: 3,
						precioUnitarioCentavos: 5000,
						costoUnitarioCc: null,
						tipo: 'mercancia'
					}
				]
			},
			{
				id: 'v2',
				entregadoEn: new Date(2026, 10, 12, 12).getTime(),
				lineas: [
					{
						refId: 'galletas',
						nombre: 'Galletas',
						cantidad: 2,
						precioUnitarioCentavos: 3500,
						costoUnitarioCc: 225000
					},
					{
						refId: 'tazas',
						nombre: 'Tazas',
						cantidad: 1,
						precioUnitarioCentavos: 5000,
						costoUnitarioCc: null,
						tipo: 'mercancia'
					}
				]
			},
			{
				id: 'v3',
				entregadoEn: new Date(2026, 10, 20, 12).getTime(),
				lineas: [
					{
						refId: 'pastel',
						nombre: 'Pastel',
						cantidad: 1,
						precioUnitarioCentavos: 20000,
						costoUnitarioCc: 500000
					}
				]
			}
		]);
		ruta.params.mes = '2026-11';
		demora.activa = true;
		montar();

		await expect.element(page.getByText(M.ventas.cargando, { exact: true })).toBeInTheDocument();
		expect(page.getByText(M.ventas.mesVacio, { exact: true }).query()).toBeNull();
		expect(document.title).toBe(M.comun.tituloDe(M.ventas.cargando));
		demora.activa = false;
		demora.resolver?.();

		const titulo = page.getByRole('heading', { level: 1, name: 'Noviembre' });
		await expect.element(titulo).toBeInTheDocument();
		expect(titulo.element().getAttribute('tabindex')).toBe('-1');
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
		await expect
			.element(page.getByRole('button', { name: M.comun.volverA(M.ventas.titulo) }))
			.toBeInTheDocument();
		await esperar(() => expect(productos()).toHaveLength(3));
		expect(parrafos()).toEqual([
			'Vendido: $1,310.00.',
			'Ganancia: $475.00.',
			'3 pedidos entregados.',
			'La ganancia no cuenta 2 productos sin costo.'
		]);
		await expect
			.element(page.getByRole('heading', { level: 2, name: M.ventas.productosTitulo }))
			.toBeInTheDocument();
		expect(productos()).toEqual([
			'26 Galletas: vendido $910.00, ganancia $325.00.',
			'1 Pastel: vendido $200.00, ganancia $150.00.',
			'4 Tazas: vendido $200.00, sin costo.'
		]);
		const cifrasDestacadas = [
			...document.querySelectorAll('.pantalla > p .cifra')
		] as HTMLElement[];
		expect(cifrasDestacadas.map((cifra) => cifra.textContent)).toEqual(['$1,310.00', '$475.00']);
		for (const cifra of cifrasDestacadas) {
			expect(getComputedStyle(cifra).fontSize).toBe(
				`${1.35 * parseFloat(getComputedStyle(document.documentElement).fontSize)}px`
			);
			expect(getComputedStyle(cifra).fontWeight).toBe('700');
		}
		const [vendido, ganancia] = cifrasDestacadas.map((cifra) => getComputedStyle(cifra).color);
		expect(vendido).toBe(getComputedStyle(document.body).color);
		expect(ganancia).not.toBe(vendido);
		const filaProducto = document.querySelector('ul.bloque li') as HTMLElement;
		const nombre = filaProducto.querySelector('.nombre') as HTMLElement;
		const datos = filaProducto.querySelector('.datos') as HTMLElement;
		expect(nombre.textContent).toBe('26 Galletas');
		expect(datos.getBoundingClientRect().top).toBeGreaterThanOrEqual(
			nombre.getBoundingClientRect().bottom
		);
		expect(datos.textContent).toContain(M.ventas.etiquetaVendido);
		expect(datos.textContent).toContain(M.ventas.etiquetaGanancia);
		expect(document.querySelectorAll('ul.bloque button, ul.bloque a')).toHaveLength(0);
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('muestra el año en el título cuando el mes es de otro año', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 20, 12));
		await sembrar([
			{
				id: 'viejo',
				entregadoEn: new Date(2025, 10, 10, 12).getTime(),
				lineas: [
					{
						refId: 'galletas',
						nombre: 'Galletas',
						cantidad: 1,
						precioUnitarioCentavos: 10000,
						costoUnitarioCc: 600000
					}
				]
			}
		]);
		ruta.params.mes = '2025-11';
		montar();

		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Noviembre de 2025' }))
			.toBeInTheDocument();
		await esperar(() => expect(productos()).toHaveLength(1));
	});

	it('dice que no hay ventas en este mes con un mes vacío o mal escrito', async () => {
		ruta.params.mes = '2026-10';
		montar();

		await expect.element(page.getByText(M.ventas.mesVacio, { exact: true })).toBeInTheDocument();
		expect(productos()).toEqual([]);
		await esperar(() => expect(document.title).toBe(M.comun.tituloDe('Octubre')));
		expect(document.title).toBe(M.comun.tituloDe(document.querySelector('h1')?.textContent ?? ''));
		await vistas.pop()!.unmount();

		ruta.params.mes = 'noviembre';
		montar();
		await expect.element(page.getByText(M.ventas.mesVacio, { exact: true })).toBeInTheDocument();
		await esperar(() => expect(document.title).toBe(M.comun.tituloDe(M.ventas.titulo)));
	});

	it('muestra por separado una receta y una mercancía con el mismo nombre', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 20, 12));
		await sembrar([
			{
				id: 'v1',
				entregadoEn: new Date(2026, 10, 10, 12).getTime(),
				lineas: [
					{
						refId: 'galletas',
						nombre: 'Galletas',
						cantidad: 2,
						precioUnitarioCentavos: 10000,
						costoUnitarioCc: 600000
					},
					{
						refId: 'galletas',
						nombre: 'Galletas',
						cantidad: 1,
						precioUnitarioCentavos: 15000,
						costoUnitarioCc: 500000,
						tipo: 'mercancia'
					}
				]
			}
		]);
		ruta.params.mes = '2026-11';
		montar();

		await esperar(() => expect(productos()).toHaveLength(2));
		expect(productos()).toEqual([
			'1 Galletas: vendido $150.00, ganancia $100.00.',
			'2 Galletas: vendido $200.00, ganancia $80.00.'
		]);
	});

	it('muestra la ganancia conocida de un producto con alguna venta sin costo', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 20, 12));
		await sembrar([
			{
				id: 'v1',
				entregadoEn: new Date(2026, 10, 5, 12).getTime(),
				lineas: [
					{
						refId: 'galletas',
						nombre: 'Galletas',
						cantidad: 2,
						precioUnitarioCentavos: 10000,
						costoUnitarioCc: 600000
					}
				]
			},
			{
				id: 'v2',
				entregadoEn: new Date(2026, 10, 15, 12).getTime(),
				lineas: [
					{
						refId: 'galletas',
						nombre: 'Galletas',
						cantidad: 1,
						precioUnitarioCentavos: 10000,
						costoUnitarioCc: null
					}
				]
			},
			{
				id: 'v3',
				entregadoEn: new Date(2026, 10, 20, 12).getTime(),
				lineas: [
					{
						refId: 'cupcakes',
						nombre: 'Cupcakes',
						cantidad: 1,
						precioUnitarioCentavos: 10000,
						costoUnitarioCc: 500000
					}
				]
			}
		]);
		ruta.params.mes = '2026-11';
		montar();

		await esperar(() =>
			expect(parrafos()).toEqual([
				'Vendido: $400.00.',
				'Ganancia: $130.00.',
				'3 pedidos entregados.',
				'La ganancia no cuenta 1 producto sin costo.'
			])
		);
		expect(productos()).toEqual([
			'3 Galletas: vendido $300.00, ganancia $80.00.',
			'1 Cupcakes: vendido $100.00, ganancia $50.00.'
		]);
	});

	it('el dedo encuentra la frase del producto en toda la fila y su recuadro la cubre', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 20, 12));
		await sembrar([
			{
				id: 'v1',
				entregadoEn: new Date(2026, 10, 3, 12).getTime(),
				lineas: [
					{
						refId: 'galletas',
						nombre: 'Galletas',
						cantidad: 2,
						precioUnitarioCentavos: 3500,
						costoUnitarioCc: 225000
					}
				]
			}
		]);
		ruta.params.mes = '2026-11';
		montar();
		await esperar(() =>
			expect(productos()).toEqual(['2 Galletas: vendido $70.00, ganancia $25.00.'])
		);
		const pantalla = document.querySelector('.pantalla') as HTMLElement;
		for (const ancho of [320, 400]) {
			pantalla.style.width = `${ancho}px`;
			const fila = document.querySelector('ul.bloque li') as HTMLElement;
			const frase = [...fila.querySelectorAll('span')].find(
				(span) => span.textContent?.trim() === '2 Galletas: vendido $70.00, ganancia $25.00.'
			) as HTMLElement;
			comprobarBloque(fila, frase);
			expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
		}
	});
});
