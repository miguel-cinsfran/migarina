import '../../app.css';
import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { enfocarLlegada, prepararLlegada, resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import type { PedidoListado } from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import type { Moneda } from '$lib/dominio/tipos';
import { M } from '$lib/mensajes/ui';
import ListaDePedidos from './ListaDePedidos.svelte';
import PantallaDePedidos from './PantallaDePedidos.svelte';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };
const AHORA = new Date(2026, 8, 28, 12, 0).getTime();
const sinRegion = { rules: { region: { enabled: false } } };

function pedidos(cantidad: number): PedidoListado[] {
	return Array.from({ length: cantidad }, (_, indice) => ({
		id: `pedido-${indice + 1}`,
		clienteId: 'maria',
		fechaEntrega: '',
		horaEntrega: '',
		lugarEntrega: '',
		envioCentavos: 0,
		pagos: [],
		notas: '',
		estado: 'entregado' as const,
		creadoEn: 1,
		entregadoEn: AHORA,
		nombreCliente: `Cliente ${indice + 1}`,
		telefonoCliente: '',
		totalCentavos: 10000,
		saldoCentavos: 0,
		cantidadLineas: 1
	}));
}

function propiedades(cantidad: number) {
	return {
		titulo: 'Entregados',
		pedidos: pedidos(cantidad),
		moneda,
		vacio: 'No hay pedidos entregados.',
		ahora: AHORA
	};
}

function filas(): HTMLElement[] {
	return [...document.querySelectorAll<HTMLElement>('ul li button[data-abre]')];
}

function envolverEnMain(): void {
	const marco = document.createElement('main');
	document.body.append(marco);
	const seccion = document.querySelector('section');
	if (seccion?.parentElement) marco.append(seccion.parentElement);
}

function botonMostrarMas() {
	return page.getByRole('button', { name: M.comun.botonMostrarMas });
}

afterEach(() => {
	prepararLlegada(null);
	resetearSupresionAnuncioDeRuta();
	document.body.innerHTML = '';
});

describe('ListaDePedidos por tramos', () => {
	it('con 120 pedidos muestra 50 y el botón secundario fuera de la lista', async () => {
		render(ListaDePedidos, propiedades(120));

		await expect.element(botonMostrarMas()).toBeInTheDocument();
		const visibles = filas();
		expect(visibles).toHaveLength(50);
		expect(visibles[0].getAttribute('data-abre')).toBe('/pedidos/pedido-1');
		expect(visibles[49].getAttribute('data-abre')).toBe('/pedidos/pedido-50');
		const boton = botonMostrarMas().element() as HTMLElement;
		expect(boton.classList.contains('boton-secundario')).toBe(true);
		expect(boton.closest('ul')).toBeNull();
		expect(boton.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
	});

	it('con 50 pedidos justos no muestra el botón', async () => {
		render(ListaDePedidos, propiedades(50));

		await expect.poll(() => filas()).toHaveLength(50);
		expect(filas()[49].getAttribute('data-abre')).toBe('/pedidos/pedido-50');
		expect(botonMostrarMas().elements()).toEqual([]);
	});

	it('cada toque agrega 50, deja el foco en la fila nueva y el botón desaparece al final', async () => {
		render(ListaDePedidos, propiedades(120));

		await botonMostrarMas().click();
		await expect.poll(() => filas()).toHaveLength(100);
		expect(document.activeElement).toBe(filas()[50]);
		expect(filas()[50].getAttribute('data-abre')).toBe('/pedidos/pedido-51');
		await expect.element(botonMostrarMas()).toBeInTheDocument();

		await botonMostrarMas().click();
		await expect.poll(() => filas()).toHaveLength(120);
		expect(document.activeElement).toBe(filas()[100]);
		expect(filas()[100].getAttribute('data-abre')).toBe('/pedidos/pedido-101');
		expect(botonMostrarMas().elements()).toEqual([]);
	});

	it('con la llegada preparada para el pedido 75 dibuja 100 filas y enfoca la suya', async () => {
		prepararLlegada('/pedidos/pedido-75');
		render(ListaDePedidos, propiedades(120));
		envolverEnMain();
		await expect.poll(() => filas()).toHaveLength(100);
		expect(enfocarLlegada()).toBe(true);
		expect(document.activeElement).toBe(filas()[74]);
		expect(document.activeElement?.getAttribute('data-abre')).toBe('/pedidos/pedido-75');
	});

	it('el buscador sigue buscando en todos los pedidos y no cambia el tope', async () => {
		await db.open();
		render(PantallaDePedidos, {
			titulo: 'Entregados',
			pedidos: pedidos(120),
			vacio: 'No hay pedidos entregados.'
		});

		const buscador = page.getByRole('searchbox', { name: M.busqueda.pedidos.etiqueta });
		await expect.element(buscador).toBeInTheDocument();
		expect(filas()).toHaveLength(50);

		await buscador.fill('Cliente 75');
		await expect.poll(() => filas()).toHaveLength(1);
		expect(filas()[0].getAttribute('data-abre')).toBe('/pedidos/pedido-75');

		await buscador.fill('');
		await expect.poll(() => filas()).toHaveLength(50);
		await expect.element(botonMostrarMas()).toBeInTheDocument();
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(ListaDePedidos, propiedades(120));

		await expect.element(botonMostrarMas()).toBeInTheDocument();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
