import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { obtenerAvisoVisible, resetearAvisoVisible } from '$lib/a11y/avisar.svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import {
	agregarLinea,
	agregarLineaDePedido,
	crearIngrediente,
	crearMercancia,
	crearPedido,
	crearReceta,
	eliminarMercancia,
	guardarAjustes,
	obtenerPedido
} from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import Pagina from './+page.svelte';

const sinRegion = { rules: { region: { enabled: false } } };
const tituloInicial = document.title;
const ruta = vi.hoisted(() => ({ params: { id: '' } }));
const avisos = vi.hoisted(() => ({ llamadas: [] as string[] }));
vi.mock('$app/state', () => ({ page: ruta }));
vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));
vi.mock('$lib/a11y/avisar.svelte', async (importOriginal) => {
	const original = await importOriginal<typeof import('$lib/a11y/avisar.svelte')>();
	return {
		...original,
		avisar: (mensaje: string, tipo?: 'exito' | 'error') => {
			avisos.llamadas.push(mensaje);
			original.avisar(mensaje, tipo);
		}
	};
});

const vistas: ReturnType<typeof render>[] = [];

function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
	return vista;
}

async function sembrarGalletas(): Promise<string> {
	const ingrediente = await crearIngrediente(undefined, {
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
	await agregarLinea(undefined, receta, ingrediente, 1000, 'g');
	return receta;
}

async function sembrar(
	opciones: {
		fechaEntrega?: string;
		repiteCada?: 1 | 2;
		conTaza?: boolean;
		adelantoCentavos?: number;
	} = {}
): Promise<string> {
	const galletas = await sembrarGalletas();
	const id = await crearPedido(undefined, {
		clienteId: null,
		fechaEntrega: opciones.fechaEntrega ?? '2026-12-25',
		adelantoCentavos: opciones.adelantoCentavos ?? 1000,
		notas: '',
		...(opciones.repiteCada === undefined ? {} : { repiteCada: opciones.repiteCada })
	});
	await agregarLineaDePedido(undefined, id, {
		tipo: 'receta',
		refId: galletas,
		cantidad: 1,
		precioUnitarioCentavos: 1000
	});
	if (opciones.conTaza) {
		const taza = await crearMercancia(undefined, 'Taza', null);
		await db.lineasDePedido.add({
			id: `taza-${id}`,
			pedidoId: id,
			tipo: 'mercancia',
			refId: taza,
			nombre: 'Taza',
			cantidad: 1,
			precioUnitarioCentavos: 500,
			costoUnitarioCc: null,
			creadoEn: 2
		});
		await eliminarMercancia(undefined, taza);
	}
	return id;
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	vi.useRealTimers();
	await db.pedidos.clear();
	await db.clientes.clear();
	await db.lineasDePedido.clear();
	await db.ingredientes.clear();
	await db.cambiosDePrecio.clear();
	await db.recetas.clear();
	await db.lineasDeReceta.clear();
	await db.mercancias.clear();
	await db.compras.clear();
	await db.gastosDeCompra.clear();
	await guardarAjustes(db, { negocio: undefined });
	resetearAvisoVisible();
	avisos.llamadas = [];
	resetearSupresionAnuncioDeRuta();
	document.title = tituloInicial;
	ruta.params.id = '';
});

describe('repetición en la ficha de pedido', () => {
	it('dice cada semana o cada dos semanas debajo de la entrega, y no en entregado', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 25, 12));
		ruta.params.id = await sembrar({ repiteCada: 1 });
		montar();

		await expect
			.element(page.getByText(M.pedidos.entregaCuando('hoy', '25 de diciembre')))
			.toBeInTheDocument();
		const entrega = page.getByText(M.pedidos.entregaCuando('hoy', '25 de diciembre')).element();
		const repite = page.getByText('Se repite cada semana.').element();
		expect(entrega.compareDocumentPosition(repite) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING
		);
		expect(document.body.textContent).not.toContain('Se repite cada dos semanas.');
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
		for (const vista of vistas.splice(0)) await vista.unmount();
		await db.pedidos.clear();
		await db.lineasDePedido.clear();
		await db.ingredientes.clear();
		await db.cambiosDePrecio.clear();
		await db.recetas.clear();
		await db.lineasDeReceta.clear();

		ruta.params.id = await sembrar({ repiteCada: 2 });
		montar();
		await expect.element(page.getByText('Se repite cada dos semanas.')).toBeInTheDocument();
		await page.getByRole('button', { name: M.pedidos.botonEntregado }).click();
		await expect
			.element(page.getByRole('button', { name: M.pedidos.botonPendiente }))
			.toBeInTheDocument();
		expect(document.body.textContent).not.toContain('Se repite cada dos semanas.');
	});

	it('avisa una sola vez con el día del siguiente y deja el foco en el título', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 25, 12));
		ruta.params.id = await sembrar({ repiteCada: 1 });
		montar();

		await page.getByRole('button', { name: M.pedidos.botonEntregado }).click();
		await expect
			.element(page.getByRole('button', { name: M.pedidos.botonPendiente }))
			.toBeInTheDocument();

		expect(avisos.llamadas).toEqual([
			'Pedido entregado. El siguiente es para el 1 de enero de 2027.'
		]);
		expect(obtenerAvisoVisible()?.mensaje).toBe(avisos.llamadas[0]);
		expect(document.activeElement).toBe(document.querySelector('h1'));
		const entregado = await obtenerPedido(undefined, ruta.params.id);
		const siguiente = await obtenerPedido(undefined, entregado!.siguienteId!);
		expect(siguiente).toMatchObject({ fechaEntrega: '2027-01-01', estado: 'pendiente' });
	});

	it('dice el día de la semana cuando el siguiente queda a seis días', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 26, 12));
		ruta.params.id = await sembrar({ repiteCada: 1 });
		montar();

		await page.getByRole('button', { name: M.pedidos.botonEntregado }).click();
		await expect
			.element(page.getByRole('button', { name: M.pedidos.botonPendiente }))
			.toBeInTheDocument();
		expect(obtenerAvisoVisible()?.mensaje).toBe(
			'Pedido entregado. El siguiente es para el viernes 1 de enero de 2027.'
		);
	});

	it('dice para mañana cuando el siguiente cae al día siguiente', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 24, 12));
		ruta.params.id = await sembrar({ fechaEntrega: '2026-12-18', repiteCada: 1 });
		montar();

		await page.getByRole('button', { name: M.pedidos.botonEntregado }).click();
		await expect
			.element(page.getByRole('button', { name: M.pedidos.botonPendiente }))
			.toBeInTheDocument();
		expect(obtenerAvisoVisible()?.mensaje).toBe('Pedido entregado. El siguiente es para mañana.');
	});

	it('nombra los productos omitidos en el aviso del siguiente', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 25, 12));
		ruta.params.id = await sembrar({ repiteCada: 1, conTaza: true, adelantoCentavos: 1500 });
		montar();

		await page.getByRole('button', { name: M.pedidos.botonEntregado }).click();
		await expect
			.element(page.getByRole('button', { name: M.pedidos.botonPendiente }))
			.toBeInTheDocument();
		expect(obtenerAvisoVisible()?.mensaje).toBe(
			'Pedido entregado. El siguiente es para el 1 de enero de 2027, sin Taza.'
		);
	});

	it('al volver a pendiente y entregar otra vez no anuncia ni crea otro siguiente', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 25, 12));
		ruta.params.id = await sembrar({ repiteCada: 1 });
		montar();

		await page.getByRole('button', { name: M.pedidos.botonEntregado }).click();
		await expect
			.element(page.getByRole('button', { name: M.pedidos.botonPendiente }))
			.toBeInTheDocument();
		await page.getByRole('button', { name: M.pedidos.botonPendiente }).click();
		await expect
			.element(page.getByRole('button', { name: M.pedidos.botonEntregado }))
			.toBeInTheDocument();
		await page.getByRole('button', { name: M.pedidos.botonEntregado }).click();
		await expect
			.element(page.getByRole('button', { name: M.pedidos.botonPendiente }))
			.toBeInTheDocument();

		expect(obtenerAvisoVisible()?.mensaje).toBe('Pedido entregado.');
		expect(await db.pedidos.count()).toBe(2);
	});

	it('al cobrar el saldo avisa con el texto de antes, con y sin siguiente', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 25, 12));
		ruta.params.id = await sembrar({ repiteCada: 1, adelantoCentavos: 0 });
		montar();

		await page.getByRole('button', { name: M.pedidos.botonEntregado }).click();
		await page.getByRole('button', { name: M.pedidos.botonSiCobrado }).click();
		await expect
			.element(page.getByRole('button', { name: M.pedidos.botonPendiente }))
			.toBeInTheDocument();
		expect(avisos.llamadas).toEqual([
			'Pedido entregado. Cobrado: $10.00. El siguiente es para el 1 de enero de 2027.'
		]);
		for (const vista of vistas.splice(0)) await vista.unmount();
		await db.pedidos.clear();
		await db.lineasDePedido.clear();
		await db.ingredientes.clear();
		await db.cambiosDePrecio.clear();
		await db.recetas.clear();
		await db.lineasDeReceta.clear();
		avisos.llamadas = [];

		ruta.params.id = await sembrar({ adelantoCentavos: 0 });
		montar();
		await page.getByRole('button', { name: M.pedidos.botonEntregado }).click();
		await page.getByRole('button', { name: M.pedidos.botonSiCobrado }).click();
		await expect
			.element(page.getByRole('button', { name: M.pedidos.botonPendiente }))
			.toBeInTheDocument();
		expect(avisos.llamadas).toEqual(['Pedido entregado. Cobrado: $10.00.']);
	});

	it('sin cobrar el saldo avisa con el texto de antes, con y sin siguiente', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 25, 12));
		ruta.params.id = await sembrar({ repiteCada: 1, adelantoCentavos: 0 });
		montar();

		await page.getByRole('button', { name: M.pedidos.botonEntregado }).click();
		await page.getByRole('button', { name: M.pedidos.botonTodaviaNo }).click();
		await expect
			.element(page.getByRole('button', { name: M.pedidos.botonPendiente }))
			.toBeInTheDocument();
		expect(avisos.llamadas).toEqual([
			'Pedido entregado. Falta cobrar: $10.00. El siguiente es para el 1 de enero de 2027.'
		]);
		for (const vista of vistas.splice(0)) await vista.unmount();
		await db.pedidos.clear();
		await db.lineasDePedido.clear();
		await db.ingredientes.clear();
		await db.cambiosDePrecio.clear();
		await db.recetas.clear();
		await db.lineasDeReceta.clear();
		avisos.llamadas = [];

		ruta.params.id = await sembrar({ adelantoCentavos: 0 });
		montar();
		await page.getByRole('button', { name: M.pedidos.botonEntregado }).click();
		await page.getByRole('button', { name: M.pedidos.botonTodaviaNo }).click();
		await expect
			.element(page.getByRole('button', { name: M.pedidos.botonPendiente }))
			.toBeInTheDocument();
		expect(avisos.llamadas).toEqual(['Pedido entregado. Falta cobrar: $10.00.']);
	});

	it('un pedido que no se repite se entrega con el aviso de siempre', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 25, 12));
		ruta.params.id = await sembrar();
		montar();

		await page.getByRole('button', { name: M.pedidos.botonEntregado }).click();
		await expect
			.element(page.getByRole('button', { name: M.pedidos.botonPendiente }))
			.toBeInTheDocument();

		expect(obtenerAvisoVisible()?.mensaje).toBe('Pedido entregado.');
		expect(await db.pedidos.count()).toBe(1);
	});
});
