import 'fake-indexeddb/auto';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible } from '$lib/a11y/avisar.svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import { crearPedido } from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import { DURACION_FESTEJO_MS, estaFestejando } from '$lib/miga/festejo.svelte';
import { esperar } from '$lib/pruebas/esperar';
import Pagina from './+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' } }));
vi.mock('$app/state', () => ({ page: ruta }));
vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

const vistas: ReturnType<typeof render>[] = [];

function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
	return vista;
}

async function sembrarPedidoConSaldo(): Promise<string> {
	const id = await crearPedido(undefined, {
		clienteId: null,
		fechaEntrega: '',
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
		costoUnitarioCc: 0,
		creadoEn: 1
	});
	return id;
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	if (estaFestejando()) {
		await new Promise((resolver) => setTimeout(resolver, DURACION_FESTEJO_MS));
		expect(estaFestejando()).toBe(false);
	}
	await db.pedidos.clear();
	await db.clientes.clear();
	await db.lineasDePedido.clear();
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	ruta.params.id = '';
});

describe('festejo desde la ficha de pedido', () => {
	it('al entregar con saldo y responder que se cobró, festeja', async () => {
		ruta.params.id = await sembrarPedidoConSaldo();
		montar();
		await page.getByRole('button', { name: M.pedidos.botonEntregado }).click();
		await page.getByRole('button', { name: M.pedidos.botonSiCobrado }).click();

		await esperar(() => expect(estaFestejando()).toBe(true));
	});

	it('al responder que todavía no no festeja y ofrece registrar el cobro', async () => {
		ruta.params.id = await sembrarPedidoConSaldo();
		montar();
		await page.getByRole('button', { name: M.pedidos.botonEntregado }).click();
		await page.getByRole('button', { name: M.pedidos.botonTodaviaNo }).click();
		await expect
			.element(page.getByRole('link', { name: M.pedidos.botonRegistrarCobro }))
			.toHaveAttribute('href', `/pedidos/${ruta.params.id}/cobros`);
		expect(estaFestejando()).toBe(false);
	});
});
