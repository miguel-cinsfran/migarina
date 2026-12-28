import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible, obtenerAvisoVisible } from '$lib/a11y/avisar.svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import AgregarAlPedido from '$lib/componentes/AgregarAlPedido.svelte';
import FormularioDeLinea from '$lib/componentes/FormularioDeLinea.svelte';
import {
	agregarLinea,
	agregarPresentacion,
	crearIngrediente,
	crearReceta,
	guardarPrecioDeReceta
} from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import type { Moneda } from '$lib/dominio/tipos';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import Pagina from './+page.svelte';
import Costos from './costos/+page.svelte';
import Editar from './editar/+page.svelte';
import Precio from './precio/+page.svelte';
import Presentaciones from './presentaciones/+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' } }));
vi.mock('$app/state', () => ({ page: ruta }));
vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };
const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];

function montar(componente: Parameters<typeof render>[0]) {
	vistas.push(render(componente));
}

function filas(): HTMLButtonElement[] {
	return [...document.querySelectorAll<HTMLButtonElement>('ul.bloque > li > button.fila')];
}

async function sembrarPastel(): Promise<string> {
	const azucar = await crearIngrediente(undefined, {
		nombre: 'Azúcar',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 50000
	});
	const harina = await crearIngrediente(undefined, {
		nombre: 'Harina',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 20000
	});
	const id = await crearReceta(undefined, {
		nombre: 'Pastel',
		piezas: 10,
		recargoPorciento: null,
		preparacion: ''
	});
	await agregarLinea(undefined, id, azucar, 200, 'g');
	await agregarLinea(undefined, id, harina, 2, 'taza');
	return id;
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	for (const tabla of db.tables) {
		if (tabla.name !== 'ajustes') await tabla.clear();
	}
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	vi.restoreAllMocks();
	ruta.params.id = '';
	document.querySelectorAll('[data-sonda]').forEach((nodo) => nodo.remove());
});

describe('receta con el costo incompleto en las pantallas', () => {
	it('la ficha avisa, no dice ganancia y la fila Cuánto cuesta dice Costo incompleto', async () => {
		ruta.params.id = await sembrarPastel();
		montar(Pagina);
		await esperar(() => expect(filas()).toHaveLength(7));

		await expect
			.element(page.getByText('Falta el peso de una taza de Harina.'))
			.toBeInTheDocument();
		expect(document.querySelector('p.precio')).toBeNull();
		expect(document.querySelector('p.ganancia')).toBeNull();
		expect(filas()[5].getAttribute('aria-label')).toBe(
			M.ajustes.nombreDeFila(M.recetas.resumenTitulo, 'Costo incompleto')
		);
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('las filas de la ficha miden lo mismo que las de Configuración', async () => {
		ruta.params.id = await sembrarPastel();
		montar(Pagina);
		await esperar(() => expect(filas()).toHaveLength(7));

		const sonda = document.createElement('ul');
		sonda.className = 'bloque';
		sonda.dataset.sonda = 'configuracion';
		document.body.appendChild(sonda);

		expect(getComputedStyle(document.querySelector('ul.bloque')!).rowGap).toBe(
			getComputedStyle(sonda).rowGap
		);
	});

	it('con precio fijo la ficha dice el precio, no la ganancia, y la fila sigue incompleta', async () => {
		const id = await sembrarPastel();
		await guardarPrecioDeReceta(undefined, id, {
			recargoPorciento: null,
			precioFijoCentavos: 4000
		});
		ruta.params.id = id;
		montar(Pagina);
		await esperar(() => expect(filas()).toHaveLength(7));

		expect(document.querySelector('p.precio')?.textContent).toContain('$40.00');
		expect(document.querySelector('p.ganancia')).toBeNull();
		await expect
			.element(page.getByText('Falta el peso de una taza de Harina.'))
			.toBeInTheDocument();
		expect(filas()[5].getAttribute('aria-label')).toBe(
			M.ajustes.nombreDeFila(M.recetas.resumenTitulo, 'Costo incompleto')
		);
	});

	it('al guardar un precio fijo con costo incompleto no avisa ninguna ganancia', async () => {
		ruta.params.id = await sembrarPastel();
		montar(Precio);
		await esperar(() =>
			expect(page.getByRole('radio', { name: 'Precio fijo' }).elements()).toHaveLength(1)
		);
		expect(page.getByText(/Cuesta .* cada pieza/).elements()).toHaveLength(0);

		await page.getByRole('radio', { name: 'Precio fijo' }).click();
		await page.getByLabelText(M.comun.etiquetaPrecioDeVenta).fill('40.00');
		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();

		await esperar(() => expect(obtenerAvisoVisible()).not.toBeNull());
		expect(obtenerAvisoVisible()?.mensaje).toBe(M.comun.precioGuardado('$40.00', ''));
	});

	it('una presentación de la receta sale sin ganancia aunque tenga precio fijo', async () => {
		const id = await sembrarPastel();
		await guardarPrecioDeReceta(undefined, id, {
			recargoPorciento: null,
			precioFijoCentavos: 4000
		});
		await agregarPresentacion(undefined, id, 'Docena', 12, 38000);
		ruta.params.id = id;
		montar(Presentaciones);

		await expect
			.element(page.getByRole('button', { name: 'Docena, 12 piezas, $380.00.' }))
			.toBeInTheDocument();
		expect(document.body.textContent).not.toContain('Ganas');
	});

	it('la pantalla de costos muestra las sumas y el aviso, sin docena', async () => {
		const id = await sembrarPastel();
		await guardarPrecioDeReceta(undefined, id, {
			recargoPorciento: null,
			precioFijoCentavos: 4000
		});
		ruta.params.id = id;
		montar(Costos);

		await expect
			.element(page.getByText('Falta el peso de una taza de Harina.'))
			.toBeInTheDocument();
		await expect
			.element(page.getByText(`${M.recetas.resumenEtiquetaIngredientes} $100.00`).first())
			.toBeInTheDocument();
		await expect
			.element(page.getByText(`${M.recetas.resumenEtiquetaPorPieza} $10.00`).first())
			.toBeInTheDocument();
		expect(document.body.textContent).not.toContain(M.recetas.resumenEtiquetaDocena);
	});

	it('la pantalla de datos no repite el título Editar receta', async () => {
		ruta.params.id = await sembrarPastel();
		montar(Editar);

		await expect
			.element(page.getByRole('heading', { level: 1, name: M.recetas.tituloDatosDe('Pastel') }))
			.toBeInTheDocument();
		await esperar(() => expect(document.querySelectorAll('h2')).toHaveLength(0));
		expect(document.body.textContent).not.toContain(M.recetas.formTituloEditar);
		expect(document.querySelector('form')?.getAttribute('aria-label')).toBe(
			M.recetas.formTituloEditar
		);
	});

	it('la etiqueta y la lista de ingredientes se ven como los demás campos', () => {
		render(AgregarAlPedido, {
			recetas: [],
			mercancias: [{ id: 'taza', nombre: 'Taza' }],
			moneda,
			alAgregar: vi.fn()
		});
		const referenciaSelect = document.querySelector('#producto-de-pedido') as HTMLSelectElement;
		const referenciaLabel = document.querySelector('#producto-de-pedido-etiqueta') as HTMLElement;
		render(FormularioDeLinea, {
			ingredientes: [
				{
					id: 'harina',
					nombre: 'Harina',
					familia: 'peso',
					cantidadBase: 1000,
					precioCentavos: 50000
				}
			],
			onAgregado: vi.fn()
		});
		const select = document.querySelector('#ingrediente-de-linea') as HTMLSelectElement;
		const label = document.querySelector('#ingrediente-de-linea-etiqueta') as HTMLElement;

		for (const propiedad of [
			'borderTopWidth',
			'borderTopColor',
			'borderRadius',
			'backgroundColor',
			'minHeight'
		]) {
			expect(getComputedStyle(select)[propiedad as keyof CSSStyleDeclaration]).toBe(
				getComputedStyle(referenciaSelect)[propiedad as keyof CSSStyleDeclaration]
			);
		}
		expect(getComputedStyle(label).fontWeight).toBe(getComputedStyle(referenciaLabel).fontWeight);
	});
});
