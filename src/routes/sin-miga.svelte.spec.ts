import 'fake-indexeddb/auto';
import axe from 'axe-core';
import type { Component } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { listarMercanciasConCosto } from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { aCentavos } from '$lib/dominio/dinero';
import type { Moneda } from '$lib/dominio/tipos';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import Inicio from './+page.svelte';
import Configuracion from './ajustes/+page.svelte';
import Compras from './compras/+page.svelte';
import Ingredientes from './ingredientes/+page.svelte';
import Mercancias from './mercancias/+page.svelte';
import Pedidos from './pedidos/+page.svelte';
import Recetas from './recetas/+page.svelte';

vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };
const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];
const haceCincoDias = new Date(2026, 11, 19, 12).getTime();

beforeEach(async () => {
	localStorage.setItem('mostrar-miga', '0');
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(new Date(2026, 11, 24, 12));
	await db.open();
	await db.clientes.add({ id: 'alba', nombre: 'Alba', telefono: '', creadoEn: 1 });
	await db.pedidos.bulkAdd([
		{
			id: 'pendiente',
			clienteId: 'alba',
			fechaEntrega: '2026-12-25',
			horaEntrega: '',
			lugarEntrega: '',
			envioCentavos: 0,
			pagos: [],
			notas: '',
			estado: 'pendiente',
			creadoEn: 1,
			entregadoEn: null
		},
		{
			id: 'por-cobrar',
			clienteId: null,
			fechaEntrega: '',
			horaEntrega: '',
			lugarEntrega: '',
			envioCentavos: 0,
			pagos: [],
			notas: '',
			estado: 'entregado',
			creadoEn: 2,
			entregadoEn: new Date(2026, 11, 23, 12).getTime()
		}
	]);
	await db.lineasDePedido.bulkAdd(
		['pendiente', 'por-cobrar'].map((pedidoId) => ({
			id: `linea-${pedidoId}`,
			pedidoId,
			tipo: 'receta' as const,
			refId: 'galletas',
			nombre: 'Galletas',
			cantidad: 1,
			precioUnitarioCentavos: 10000,
			costoUnitarioCc: 5000,
			creadoEn: 1
		}))
	);
	await db.ingredientes.add({
		id: 'harina',
		nombre: 'Harina',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 1000,
		creadoEn: haceCincoDias
	});
	await db.cambiosDePrecio.add({
		id: 'cambio-harina',
		ingredienteId: 'harina',
		precioCentavos: 1000,
		cantidadBase: 1000,
		fecha: haceCincoDias
	});
	await db.recetas.add({
		id: 'galletas',
		nombre: 'Galletas',
		piezas: 12,
		recargoPorciento: null,
		preparacion: '',
		creadoEn: 1
	});
	await db.mercancias.add({ id: 'cajas', nombre: 'Cajas', recargoPorciento: 50, creadoEn: 1 });
	await db.compras.add({
		id: 'compra-cajas',
		mercanciaId: 'cajas',
		cantidad: 1,
		precioUnitarioCentavos: 1000,
		fecha: 1
	});
});

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	for (const tabla of db.tables) {
		if (tabla.name !== 'ajustes') await tabla.clear();
	}
	localStorage.clear();
	if (vi.isFakeTimers()) vi.useRealTimers();
});

describe('app sin Miga', () => {
	it('ninguna pantalla muestra su dibujo ni su botón y cada dato queda en un párrafo', async () => {
		const mercancias = await listarMercanciasConCosto();
		const filaMiga = M.ajustes.nombreDeFila(M.ajustes.miga.titulo, M.ajustes.miga.noSeMuestra);
		const pantallas: {
			titulo: string;
			Pagina: Component;
			dato: string;
			fila?: string;
		}[] = [
			{
				titulo: M.barra.nombres.inicio,
				Pagina: Inicio,
				dato: M.miga.inicio(
					{
						pendientes: 1,
						pasados: 0,
						paraHoy: 0,
						sinFecha: 0,
						proximoDias: 1,
						porCobrarCantidad: 1,
						porCobrarCentavos: 10000
					},
					moneda
				)
			},
			{
				titulo: M.barra.nombres.pedidos,
				Pagina: Pedidos,
				dato: M.miga.pedidos({ nombre: 'Alba', dias: 1 })
			},
			{
				titulo: M.barra.nombres.recetas,
				Pagina: Recetas,
				dato: M.miga.recetas({ cantidad: 1, sinIngredientes: 1 })
			},
			{
				titulo: M.barra.nombres.compras,
				Pagina: Compras,
				dato: M.miga.compras({ nombre: 'Harina', dias: 5 })
			},
			{
				titulo: M.barra.nombres.ajustes,
				Pagina: Configuracion,
				dato: M.miga.ajustes({ ingredientes: 1, recetas: 1, mercancias: 1, pedidos: 2 }),
				fila: filaMiga
			},
			{
				titulo: M.barra.nombres.ingredientes,
				Pagina: Ingredientes,
				dato: M.miga.ingredientes({
					cantidad: 1,
					masViejo: { nombre: 'Harina', dias: 5 }
				})
			},
			{
				titulo: M.barra.nombres.mercancias,
				Pagina: Mercancias,
				dato: M.miga.mercancias(
					{
						cantidad: 1,
						masGanancia: {
							nombre: 'Cajas',
							gananciaCentavos: aCentavos(mercancias[0].gananciaCc!)
						}
					},
					moneda
				)
			}
		];

		for (const { titulo, Pagina, dato, fila } of pantallas) {
			const vista = render(Pagina);
			vistas.push(vista);
			await esperar(() => expect(document.querySelector('h1')?.textContent).toBe(titulo));
			await esperar(() =>
				expect([...document.querySelectorAll('p')].map((parrafo) => parrafo.textContent)).toContain(
					dato
				)
			);

			const botonesMiga = [...document.querySelectorAll('button')]
				.map((boton) => boton.getAttribute('aria-label') ?? boton.textContent ?? '')
				.filter((nombre) => nombre.startsWith('Miga'));
			expect(botonesMiga).toEqual(fila ? [fila] : []);
			expect(document.querySelector('svg.gata')).toBeNull();
			expect(document.querySelector('.miga')).toBeNull();
			expect((document.body.textContent.match(/Miga/g) ?? []).length).toBe(fila ? 1 : 0);
			expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
			await vista.unmount();
			vistas.pop();
		}
	});
});
