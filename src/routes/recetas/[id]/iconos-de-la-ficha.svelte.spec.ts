import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible } from '$lib/a11y/avisar.svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import {
	agregarGastoDeReceta,
	agregarLinea,
	crearIngrediente,
	crearReceta
} from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { guardarListaGuardada } from '$lib/mercado/lista-guardada';
import { esperar } from '$lib/pruebas/esperar';
import Mercado from '../../mercado/+page.svelte';
import Pagina from './+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' } }));
vi.mock('$app/state', () => ({ page: ruta }));
vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];

function montar(componente: Parameters<typeof render>[0]) {
	vistas.push(render(componente));
}

function filas(): HTMLButtonElement[] {
	return [...document.querySelectorAll<HTMLButtonElement>('ul.bloque > li > button.fila')];
}

async function sembrarReceta(): Promise<string> {
	const harina = await crearIngrediente(undefined, {
		nombre: 'Harina',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 3000
	});
	const id = await crearReceta(undefined, {
		nombre: 'Galletas',
		piezas: 10,
		recargoPorciento: null,
		preparacion: 'Hornear'
	});
	await agregarLinea(undefined, id, harina, 500, 'g');
	await agregarGastoDeReceta(undefined, id, 'Gas', 100, 'tanda', 1700000001000);
	return id;
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	localStorage.clear();
	for (const tabla of db.tables) {
		if (tabla.name !== 'ajustes') await tabla.clear();
	}
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	vi.restoreAllMocks();
	ruta.params.id = '';
});

describe('íconos de la ficha de una receta', () => {
	it('cada fila lleva su ícono y la flecha, en ese orden', async () => {
		ruta.params.id = await sembrarReceta();
		montar(Pagina);
		await esperar(() => expect(filas()).toHaveLength(7));

		const esperados = [
			'huevo',
			'lista-numerada',
			'regalo',
			'etiqueta',
			'caja',
			'calculadora',
			'lapiz'
		];
		const botones = filas();
		for (let n = 0; n < esperados.length; n++) {
			const dibujos = [...botones[n].querySelectorAll('svg')];
			expect(dibujos, botones[n].getAttribute('aria-label') ?? '').toHaveLength(2);
			expect(dibujos[0].getAttribute('data-gesto')).toBe(esperados[n]);
			expect(dibujos[0].getAttribute('aria-hidden')).toBe('true');
			expect(dibujos[1].getAttribute('data-gesto')).toBe('chevron-derecha');
			expect(dibujos[1].getAttribute('aria-hidden')).toBe('true');
		}
	});

	it('el lector oye los mismos nombres y cada fila sigue siendo una sola parada', async () => {
		ruta.params.id = await sembrarReceta();
		montar(Pagina);
		await esperar(() => expect(filas()).toHaveLength(7));

		expect(filas().map((boton) => boton.getAttribute('aria-label'))).toEqual([
			'Ingredientes: 1 ingrediente, $15.00',
			'Preparación: 1 paso',
			'Extras: 1 extra, $1.00 por tanda',
			'Precio de venta: Con el recargo de Configuración',
			'Presentaciones: Ninguna',
			'Cuánto cuesta: Costo por pieza: $1.60',
			'Datos de la receta: Nombre, piezas y preparación'
		]);
		for (const boton of filas()) {
			expect(boton.querySelectorAll('button, a, input, [tabindex]')).toHaveLength(0);
		}
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});

describe('ícono de la lista del mercado', () => {
	it('la fila Lo que ya hay lleva el ícono de caja y la flecha, sin cambiar su nombre', async () => {
		const id = await sembrarReceta();
		guardarListaGuardada({
			tandas: { [id]: '1' },
			mercancias: [],
			enCasa: {},
			marcados: {}
		});
		montar(Mercado);
		await expect
			.element(page.getByRole('button', { name: 'Lo que ya hay: Nada' }))
			.toBeInTheDocument();
		const boton = page
			.getByRole('button', { name: 'Lo que ya hay: Nada' })
			.element() as HTMLElement;
		const dibujos = [...boton.querySelectorAll('svg')];
		expect(dibujos).toHaveLength(2);
		expect(dibujos[0].getAttribute('data-gesto')).toBe('caja');
		expect(dibujos[0].getAttribute('aria-hidden')).toBe('true');
		expect(dibujos[1].getAttribute('data-gesto')).toBe('chevron-derecha');
	});
});
