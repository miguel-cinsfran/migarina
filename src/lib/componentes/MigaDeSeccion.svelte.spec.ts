import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { tick } from 'svelte';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { db } from '$lib/datos/db';
import type { SeccionMiga } from '$lib/dominio/miga';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import MigaDeSeccion from './MigaDeSeccion.svelte';

const SECCIONES: readonly SeccionMiga[] = [
	'inicio',
	'pedidos',
	'ingredientes',
	'recetas',
	'mercancias',
	'compras',
	'ajustes'
];

beforeEach(async () => {
	localStorage.clear();
	for (const tabla of db.tables) {
		if (tabla.name !== 'ajustes') await tabla.clear();
	}
});

describe('MigaDeSeccion', () => {
	for (const seccion of SECCIONES) {
		it(`muestra el botón de Miga en ${seccion} con una base vacía`, async () => {
			const vista = await render(MigaDeSeccion, { seccion });

			await expect.element(page.getByRole('button', { name: /^Miga: / })).toBeInTheDocument();
			await vista.unmount();
		});
	}

	it('sin Miga pinta el dato en un párrafo, sin botón ni dibujo', async () => {
		localStorage.setItem('mostrar-miga', '0');
		await db.recetas.add({
			id: 'galletas',
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			preparacion: '',
			creadoEn: 1
		});
		const vista = await render(MigaDeSeccion, { seccion: 'recetas' });

		await esperar(() =>
			expect(document.querySelector('p')?.textContent).toBe(
				M.miga.recetas({ cantidad: 1, sinIngredientes: 1 })
			)
		);
		expect(document.querySelectorAll('button')).toHaveLength(0);
		expect(document.querySelector('svg.gata')).toBeNull();
		expect((await axe.run(vista.container)).violations).toEqual([]);
		await vista.unmount();
	});

	it('sin Miga no monta MigaViva aunque el dato ya estuviera en vivo', async () => {
		localStorage.setItem('mostrar-miga', '0');
		await db.recetas.add({
			id: 'galletas',
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			preparacion: '',
			creadoEn: 1
		});
		const primero = await render(MigaDeSeccion, { seccion: 'recetas' });
		await esperar(() =>
			expect(document.querySelector('p')?.textContent).toBe(
				M.miga.recetas({ cantidad: 1, sinIngredientes: 1 })
			)
		);
		await primero.unmount();

		const creado = vi.fn();
		vi.stubGlobal(
			'IntersectionObserver',
			class {
				constructor() {
					creado();
				}
				observe() {}
				disconnect() {}
			}
		);
		try {
			const vista = await render(MigaDeSeccion, { seccion: 'recetas' });
			expect(creado).not.toHaveBeenCalled();
			expect(document.querySelector('svg.gata')).toBeNull();
			await vista.unmount();
		} finally {
			vi.unstubAllGlobals();
		}
	});

	it('sin Miga y sin dato no pinta nada', async () => {
		localStorage.setItem('mostrar-miga', '0');
		const vista = await render(MigaDeSeccion, { seccion: 'recetas' });

		await new Promise((resolver) => setTimeout(resolver, 100));
		await tick();
		expect(vista.container.textContent?.trim()).toBe('');
		expect(vista.container.querySelector('p, button, svg')).toBeNull();
		await vista.unmount();
	});
});
