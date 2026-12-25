import 'fake-indexeddb/auto';
import { goto } from '$app/navigation';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import Pagina from './+page.svelte';

vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];

async function sembrar(cantidadIngredientes: number, cantidadMercancias: number) {
	await db.open();
	await db.ingredientes.bulkAdd(
		Array.from({ length: cantidadIngredientes }, (_, i) => ({
			id: `i${i}`,
			nombre: `Ingrediente ${i}`,
			familia: 'peso' as const,
			cantidadBase: 1000,
			precioCentavos: 1000,
			creadoEn: 1
		}))
	);
	await db.mercancias.bulkAdd(
		Array.from({ length: cantidadMercancias }, (_, i) => ({
			id: `m${i}`,
			nombre: `Mercancía ${i}`,
			recargoPorciento: null,
			creadoEn: 1
		}))
	);
}

function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
	return vista;
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await Promise.all([
		db.ingredientes.clear(),
		db.cambiosDePrecio.clear(),
		db.mercancias.clear(),
		db.compras.clear()
	]);
	vi.mocked(goto).mockClear();
});

describe('pantalla de compras', () => {
	it('muestra las tres filas con su valor y su destino', async () => {
		await sembrar(2, 3);
		montar();

		await expect
			.element(
				page.getByRole('button', {
					name: `${M.mercado.titulo}: ${M.compras.valorMercado}`
				})
			)
			.toBeInTheDocument();
		const ingredientes = page.getByRole('button', {
			name: `${M.barra.nombres.ingredientes}: ${M.compras.valorIngredientes(2)}`
		});
		await expect.element(ingredientes).toBeInTheDocument();
		await expect
			.element(
				page.getByRole('button', {
					name: `${M.barra.nombres.mercancias}: ${M.compras.valorMercancias(3)}`
				})
			)
			.toBeInTheDocument();

		await ingredientes.click();
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/ingredientes');
	});

	it('dice ninguno y ninguna cuando no hay ingredientes ni mercancías', async () => {
		await sembrar(0, 0);
		montar();

		await expect
			.element(
				page.getByRole('button', {
					name: `${M.barra.nombres.ingredientes}: ${M.compras.valorIngredientes(0)}`
				})
			)
			.toBeInTheDocument();
		await expect
			.element(
				page.getByRole('button', {
					name: `${M.barra.nombres.mercancias}: ${M.compras.valorMercancias(0)}`
				})
			)
			.toBeInTheDocument();
	});

	it('cada fila navega a su pantalla', async () => {
		await sembrar(0, 0);
		montar();

		await page
			.getByRole('button', { name: `${M.mercado.titulo}: ${M.compras.valorMercado}` })
			.click();
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/mercado');
		await page
			.getByRole('button', {
				name: `${M.barra.nombres.mercancias}: ${M.compras.valorMercancias(0)}`
			})
			.click();
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/mercancias');
	});

	it('no tiene violaciones de accesibilidad', async () => {
		await sembrar(1, 1);
		montar();

		await esperar(() =>
			expect(
				page
					.getByRole('button', {
						name: `${M.barra.nombres.ingredientes}: ${M.compras.valorIngredientes(1)}`
					})
					.elements()
			).toHaveLength(1)
		);
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
