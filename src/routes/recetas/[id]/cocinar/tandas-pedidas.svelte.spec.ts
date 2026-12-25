import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible } from '$lib/a11y/avisar.svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import { guardarSesion, leerSesion } from '$lib/cocina/sesion';
import { limpiarTemporizador } from '$lib/cocina/temporizador.svelte';
import { agregarLinea, crearIngrediente, crearReceta } from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { textoDeIngrediente } from '$lib/dominio/recetario';
import { piezasEscaladas } from '$lib/dominio/tandas';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import Pagina from './+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' }, url: new URL('http://localhost/recetas/') }));
vi.mock('$app/state', () => ({ page: ruta }));
const ir = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock('$app/navigation', () => ({ goto: ir }));

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];
let region: HTMLDivElement;

async function sembrar(): Promise<string> {
	const harina = await crearIngrediente(undefined, {
		nombre: 'Harina',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 50000
	});
	const id = await crearReceta(undefined, {
		nombre: 'Galletas',
		piezas: 12,
		recargoPorciento: null,
		preparacion: 'Mezcla\nHornea'
	});
	await agregarLinea(undefined, id, harina, 500, 'g');
	return id;
}

function montar(id: string, consulta = '') {
	ruta.params.id = id;
	ruta.url = new URL(`http://localhost/recetas/${id}/cocinar${consulta}`);
	const vista = render(Pagina);
	vistas.push(vista);
	return vista;
}

function parrafoCon(texto: string): HTMLParagraphElement | undefined {
	return [...document.querySelectorAll('p')].find((elemento) => elemento.textContent === texto);
}

beforeEach(() => {
	region = document.createElement('div');
	region.id = 'live-polite';
	document.body.appendChild(region);
});

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	limpiarTemporizador();
	localStorage.removeItem('cocina');
	localStorage.removeItem('cocina-temporizador');
	await Promise.all([db.recetas.clear(), db.lineasDeReceta.clear(), db.ingredientes.clear()]);
	region.remove();
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	ir.mockClear();
	ruta.params.id = '';
});

describe('tandas pedidas al abrir Cocinar', () => {
	it('usa las tandas de la dirección cuando la sesión no tiene avance', async () => {
		const id = await sembrar();
		montar(id, '?tandas=2');

		await expect
			.element(page.getByRole('combobox', { name: M.recetas.cantidadTandaLeyenda }))
			.toHaveValue('2');
		await expect
			.element(page.getByText(M.cocina.paraTandas(M.mercado.tandas(2), piezasEscaladas(12, 2))))
			.toBeInTheDocument();
		expect(leerSesion(id).tandas).toBe(2);

		await vistas.pop()?.unmount();
		montar(id, '?tandas=2.5');
		await expect
			.element(page.getByRole('combobox', { name: M.recetas.cantidadTandaLeyenda }))
			.toHaveValue('otra');
		expect(leerSesion(id).tandas).toBe(2.5);

		await vistas.pop()?.unmount();
		montar(id, '?tandas=1000');
		expect(leerSesion(id).tandas).toBe(1000);
	});

	it('ignora tandas que no son un número mayor que cero y hasta 1000', async () => {
		const id = await sembrar();

		for (const valor of ['abc', '0', '-1', '1001', '']) {
			const vista = montar(id, `?tandas=${valor}`);
			await expect
				.element(page.getByText(M.cocina.paraTandas(M.mercado.tandas(1), piezasEscaladas(12, 1))))
				.toBeInTheDocument();
			expect(leerSesion(id).tandas, valor).toBe(1);
			await vista.unmount();
			vistas.pop();
		}
	});

	it('conserva la marca y la cantidad si ya se estaba cocinando y lo dice debajo del título', async () => {
		const id = await sembrar();
		const [linea] = await db.lineasDeReceta.toArray();
		guardarSesion(id, {
			tandas: 1,
			indice: 1,
			marcados: [linea.id],
			tocadoEn: Date.now()
		});
		montar(id, '?tandas=2');

		const etiqueta = textoDeIngrediente(500, 'g', 'Harina');
		await expect.element(page.getByRole('checkbox', { name: etiqueta })).toBeChecked();
		await expect.element(page.getByText(M.cocina.paso(2, 2, 'Hornea'))).toBeInTheDocument();
		expect(leerSesion(id)).toMatchObject({ tandas: 1, indice: 1, marcados: [linea.id] });

		const titulo = page
			.getByRole('heading', { level: 1, name: M.cocina.titulo('Galletas') })
			.element();
		expect(titulo.nextElementSibling?.textContent).toBe('Ya estabas preparando 1 tanda.');
		expect(region.textContent).toBe('');
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('quita el texto al cambiar la cantidad a mano o al empezar de nuevo', async () => {
		const id = await sembrar();
		const [linea] = await db.lineasDeReceta.toArray();
		guardarSesion(id, {
			tandas: 1,
			indice: 1,
			marcados: [linea.id],
			tocadoEn: Date.now()
		});
		montar(id, '?tandas=2');

		await esperar(() => expect(parrafoCon('Ya estabas preparando 1 tanda.')).toBeDefined());
		await page.getByRole('combobox', { name: M.recetas.cantidadTandaLeyenda }).selectOptions('2');
		await esperar(() => expect(parrafoCon('Ya estabas preparando 1 tanda.')).toBeUndefined());

		await vistas.pop()?.unmount();
		guardarSesion(id, {
			tandas: 1,
			indice: 1,
			marcados: [linea.id],
			tocadoEn: Date.now()
		});
		montar(id, '?tandas=2');
		await esperar(() => expect(parrafoCon('Ya estabas preparando 1 tanda.')).toBeDefined());
		await page.getByRole('button', { name: M.cocina.botonReiniciar }).click();
		await esperar(() => expect(parrafoCon('Ya estabas preparando 1 tanda.')).toBeUndefined());
	});
});
