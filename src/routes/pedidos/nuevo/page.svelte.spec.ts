import 'fake-indexeddb/auto';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import { crearCliente } from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import { guardarTexto, leerTexto } from '$lib/preferencias/guardadas';
import Pagina from './+page.svelte';

const ruta = vi.hoisted(() => ({ url: { searchParams: new URLSearchParams() } }));
vi.mock('$app/state', () => ({ page: ruta }));
vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

const vistas: ReturnType<typeof render>[] = [];

function montar() {
	vistas.push(render(Pagina));
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await db.clientes.clear();
	localStorage.clear();
	resetearSupresionAnuncioDeRuta();
	ruta.url.searchParams = new URLSearchParams();
});

function ponerBorrador(campos: Record<string, string>) {
	guardarTexto('borradores', JSON.stringify({ 'pedido-nuevo': { campos, tocadoEn: Date.now() } }));
}

function borradorGuardado(): { campos: Record<string, string> } | undefined {
	return JSON.parse(leerTexto('borradores') ?? '{}')['pedido-nuevo'];
}

describe('nuevo pedido desde un cliente', () => {
	it('abre el desplegable en ese cliente y en Sin cliente si ya no existe', async () => {
		const id = await crearCliente(undefined, { nombre: 'María', telefono: '' });
		ruta.url.searchParams = new URLSearchParams(`cliente=${id}`);
		montar();

		const cliente = page.getByRole('combobox', { name: M.pedidos.etiquetaCliente });
		await expect.element(cliente).toHaveValue(id);
		for (const vista of vistas.splice(0)) await vista.unmount();

		ruta.url.searchParams = new URLSearchParams('cliente=inexistente');
		montar();
		await expect
			.element(page.getByRole('combobox', { name: M.pedidos.etiquetaCliente }))
			.toHaveValue('');
	});
});

describe('borrador de pedido con cliente en la dirección', () => {
	it('recupera el borrador cuando lleva el mismo cliente', async () => {
		const id = await crearCliente(undefined, { nombre: 'María', telefono: '' });
		ponerBorrador({ seleccion: id, notas: 'Sin azúcar' });
		ruta.url.searchParams = new URLSearchParams(`cliente=${id}`);
		montar();

		await expect
			.element(page.getByRole('combobox', { name: M.pedidos.etiquetaCliente }))
			.toHaveValue(id);
		await expect.element(page.getByLabelText(M.pedidos.etiquetaNotas)).toHaveValue('Sin azúcar');
		await expect
			.element(page.getByText('Se recuperó lo que quedó sin guardar.'))
			.toBeInTheDocument();
	});

	it('con otro cliente abre en blanco y pierde el borrador anterior recién al escribir', async () => {
		const maria = await crearCliente(undefined, { nombre: 'María', telefono: '' });
		const alba = await crearCliente(undefined, { nombre: 'Alba', telefono: '' });
		ponerBorrador({ seleccion: maria, notas: 'Sin azúcar' });
		ruta.url.searchParams = new URLSearchParams(`cliente=${alba}`);
		montar();

		await expect
			.element(page.getByRole('combobox', { name: M.pedidos.etiquetaCliente }))
			.toHaveValue(alba);
		await expect.element(page.getByLabelText(M.pedidos.etiquetaNotas)).toHaveValue('');
		await expect
			.element(page.getByText('Se recuperó lo que quedó sin guardar.'))
			.not.toBeInTheDocument();
		expect(borradorGuardado()?.campos.notas).toBe('Sin azúcar');

		await page.getByLabelText(M.pedidos.etiquetaNotas).fill('Otra nota');
		await expect.poll(() => borradorGuardado()?.campos.notas).toBe('Otra nota');
		expect(borradorGuardado()?.campos.seleccion).toBe(alba);
	});

	it('si el cliente del borrador ya no existe recupera el resto sin cliente', async () => {
		ponerBorrador({ seleccion: 'desaparecido', notas: 'Sin azúcar' });
		montar();

		await expect
			.element(page.getByRole('combobox', { name: M.pedidos.etiquetaCliente }))
			.toHaveValue('');
		await expect.element(page.getByLabelText(M.pedidos.etiquetaNotas)).toHaveValue('Sin azúcar');
		await expect
			.element(page.getByText('Se recuperó lo que quedó sin guardar.'))
			.toBeInTheDocument();
	});
});
