import 'fake-indexeddb/auto';
import { goto } from '$app/navigation';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible } from '$lib/a11y/avisar.svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import { crearPedido, guardarAjustes } from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import Pagina from './+page.svelte';

const tituloInicial = document.title;
const ruta = vi.hoisted(() => ({ params: { id: '' } }));
vi.mock('$app/state', () => ({ page: ruta }));
vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

const vistas: ReturnType<typeof render>[] = [];

function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
	return vista;
}

async function sembrarPedido(): Promise<string> {
	const id = await crearPedido(undefined, {
		clienteId: null,
		fechaEntrega: '',
		horaEntrega: '',
		lugarEntrega: '',
		envioCentavos: 0,
		adelantoCentavos: 500,
		notas: ''
	});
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
	await db.pedidos.clear();
	await db.clientes.clear();
	await db.lineasDePedido.clear();
	await db.ingredientes.clear();
	await db.cambiosDePrecio.clear();
	await db.recetas.clear();
	await db.lineasDeReceta.clear();
	await guardarAjustes(db, { negocio: undefined });
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	vi.mocked(goto).mockClear();
	document.title = tituloInicial;
	ruta.params.id = '';
});

describe('foco de la acción que sigue', () => {
	it('después de entregar y volver a pendiente el foco va al título', async () => {
		ruta.params.id = await sembrarPedido();
		montar();
		await page.getByRole('button', { name: M.pedidos.botonEntregado }).click();
		await page.getByRole('button', { name: M.pedidos.botonTodaviaNo }).click();
		const volver = page.getByRole('button', { name: M.pedidos.botonPendiente });
		await expect.element(volver).toBeInTheDocument();
		await expect.poll(() => document.activeElement).toBe(document.querySelector('h1'));

		await volver.click();
		await expect
			.element(page.getByRole('button', { name: M.pedidos.botonEntregado }))
			.toBeInTheDocument();
		await expect.poll(() => document.activeElement).toBe(document.querySelector('h1'));
	});
});
