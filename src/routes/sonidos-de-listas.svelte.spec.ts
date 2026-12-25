import 'fake-indexeddb/auto';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { Component } from 'svelte';
import { db } from '$lib/datos/db';
import { pagosDesdeAdelanto } from '$lib/dominio/pedidos';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import { sonido } from '$lib/sonido/sonido';
import PaginaInicio from './+page.svelte';
import PaginaPedidos from './pedidos/+page.svelte';
import PaginaRecetas from './recetas/+page.svelte';
import PaginaIngredientes from './ingredientes/+page.svelte';
import PaginaMercancias from './mercancias/+page.svelte';
import PaginaClientes from './clientes/+page.svelte';
import PaginaDecoraciones from './decoraciones/+page.svelte';

const vistas: ReturnType<typeof render>[] = [];

function montar(Pagina: Component) {
	const vista = render(Pagina);
	vistas.push(vista);
}

function pulsarEnlace(nombre: string) {
	const enlace = page.getByRole('link', { name: nombre }).element();
	enlace.addEventListener('click', (evento) => evento.preventDefault(), { once: true });
	(enlace as HTMLElement).click();
}

async function sembrarPedidos(
	cantidad: number,
	estado: 'pendiente' | 'entregado',
	adelanto: number
) {
	await db.open();
	await db.pedidos.bulkAdd(
		Array.from({ length: cantidad }, (_, i) => ({
			id: `${estado}-${i}`,
			clienteId: null,
			fechaEntrega: '',
			horaEntrega: '',
			lugarEntrega: '',
			envioCentavos: 0,
			pagos: pagosDesdeAdelanto(adelanto, 1, `${estado}-${i}`),
			notas: '',
			estado,
			creadoEn: 1,
			entregadoEn: estado === 'entregado' ? i + 1 : null
		}))
	);
	if (adelanto === 0) {
		await db.lineasDePedido.bulkAdd(
			Array.from({ length: cantidad }, (_, i) => ({
				id: `linea-${estado}-${i}`,
				pedidoId: `${estado}-${i}`,
				tipo: 'receta' as const,
				refId: 'galletas',
				nombre: 'Galletas',
				cantidad: 1,
				precioUnitarioCentavos: 10000,
				costoUnitarioCc: 0,
				creadoEn: 1
			}))
		);
	}
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await Promise.all([db.pedidos.clear(), db.lineasDePedido.clear()]);
	vi.restoreAllMocks();
});

describe.each([
	{
		nombre: 'Inicio',
		Pagina: PaginaInicio,
		etiqueta: M.pedidos.nuevoPedido,
		destino: '/pedidos/nuevo'
	},
	{
		nombre: 'Pedidos',
		Pagina: PaginaPedidos,
		etiqueta: M.pedidos.nuevoPedido,
		destino: '/pedidos/nuevo'
	},
	{
		nombre: 'Recetas',
		Pagina: PaginaRecetas,
		etiqueta: M.recetas.formTituloAgregar,
		destino: '/recetas/nueva'
	},
	{
		nombre: 'Ingredientes',
		Pagina: PaginaIngredientes,
		etiqueta: M.ingredientes.formTitulo,
		destino: '/ingredientes/nuevo'
	},
	{
		nombre: 'Mercancías',
		Pagina: PaginaMercancias,
		etiqueta: M.mercancias.formMercanciaTitulo,
		destino: '/mercancias/nueva'
	},
	{
		nombre: 'Clientes',
		Pagina: PaginaClientes,
		etiqueta: M.clientes.agregarTitulo,
		destino: '/clientes/nuevo'
	},
	{
		nombre: 'Decoraciones',
		Pagina: PaginaDecoraciones,
		etiqueta: M.decoraciones.botonAgregar,
		destino: '/decoraciones/nueva'
	}
])('sonido del enlace de crear en $nombre', ({ Pagina, etiqueta, destino }) => {
	it('reproduce nuevo', async () => {
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar(Pagina);

		const enlace = page.getByRole('link', { name: etiqueta });
		await expect.element(enlace).toBeInTheDocument();
		expect(enlace.element().getAttribute('href')).toBe(destino);
		pulsarEnlace(etiqueta);

		expect(reproducir).toHaveBeenCalledWith('nuevo');
	});
});

describe('enlaces de ver más', () => {
	it('el enlace a ver por cobrar de Inicio reproduce abrir', async () => {
		await sembrarPedidos(6, 'entregado', 0);
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar(PaginaInicio);

		await esperar(() =>
			expect(page.getByRole('link', { name: M.inicio.verPorCobrar }).elements()).toHaveLength(1)
		);
		pulsarEnlace(M.inicio.verPorCobrar);

		expect(reproducir).toHaveBeenCalledWith('abrir');
	});
});
