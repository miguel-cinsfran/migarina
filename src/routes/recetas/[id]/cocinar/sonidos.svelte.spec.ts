import 'fake-indexeddb/auto';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible } from '$lib/a11y/avisar.svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import { limpiarTemporizador } from '$lib/cocina/temporizador.svelte';
import { agregarLinea, crearIngrediente, crearReceta } from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { textoDeIngrediente } from '$lib/dominio/recetario';
import { M } from '$lib/mensajes/ui';
import { sonido } from '$lib/sonido/sonido';
import Pagina from './+page.svelte';

const ruta = vi.hoisted(() => ({
	params: { id: '' },
	url: new URL('http://localhost/recetas/')
}));
vi.mock('$app/state', () => ({ page: ruta }));
const ir = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock('$app/navigation', () => ({ goto: ir }));

const vistas: ReturnType<typeof render>[] = [];
let region: HTMLDivElement;
let urgente: HTMLDivElement;

function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
	return vista;
}

function fijarUrl(id: string) {
	ruta.params.id = id;
	ruta.url = new URL(`http://localhost/recetas/${id}/cocinar`);
}

async function guardarReceta(preparacion: string): Promise<string> {
	return crearReceta(undefined, {
		nombre: 'Galletas',
		piezas: 12,
		recargoPorciento: null,
		preparacion
	});
}

async function guardarIngrediente(nombre: string): Promise<string> {
	return crearIngrediente(undefined, {
		nombre,
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 50000
	});
}

beforeEach(() => {
	region = document.createElement('div');
	region.id = 'live-polite';
	document.body.appendChild(region);
	urgente = document.createElement('div');
	urgente.id = 'live-assertive';
	document.body.appendChild(urgente);
});

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	limpiarTemporizador();
	localStorage.removeItem('cocina');
	localStorage.removeItem('cocina-temporizador');
	await db.recetas.clear();
	await db.lineasDeReceta.clear();
	await db.ingredientes.clear();
	region.remove();
	urgente.remove();
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	vi.restoreAllMocks();
	ir.mockClear();
	ruta.params.id = '';
});

describe('sonidos de la cocina', () => {
	it('al marcar un ingrediente suena marcado', async () => {
		const harina = await guardarIngrediente('Harina');
		const id = await guardarReceta('Mezcla');
		await agregarLinea(undefined, id, harina, 500, 'g');
		fijarUrl(id);
		montar();
		const casilla = page.getByRole('checkbox', {
			name: textoDeIngrediente(500, 'g', 'Harina')
		});
		await expect.element(casilla).toBeInTheDocument();
		const reproducir = vi.spyOn(sonido, 'reproducir');

		await casilla.click();

		expect(reproducir).toHaveBeenCalledExactlyOnceWith('marcado');
	});

	it('al desmarcar un ingrediente suena desmarcado', async () => {
		const harina = await guardarIngrediente('Harina');
		const id = await guardarReceta('Mezcla');
		await agregarLinea(undefined, id, harina, 500, 'g');
		fijarUrl(id);
		montar();
		const casilla = page.getByRole('checkbox', {
			name: textoDeIngrediente(500, 'g', 'Harina')
		});
		await casilla.click();
		const reproducir = vi.spyOn(sonido, 'reproducir');

		await casilla.click();

		expect(reproducir).toHaveBeenCalledExactlyOnceWith('desmarcado');
	});

	it('al retroceder un paso suena paso', async () => {
		const id = await guardarReceta('Mezcla\nHornea');
		fijarUrl(id);
		montar();
		await page.getByRole('button', { name: M.cocina.botonSiguiente }).click();
		await expect.element(page.getByText(M.cocina.paso(2, 2, 'Hornea'))).toBeInTheDocument();
		const reproducir = vi.spyOn(sonido, 'reproducir');

		await page.getByRole('button', { name: M.cocina.botonAnterior }).click();

		expect(reproducir).toHaveBeenCalledExactlyOnceWith('paso');
	});

	it('en el primer paso Anterior no suena', async () => {
		const id = await guardarReceta('Mezcla\nHornea');
		fijarUrl(id);
		montar();
		const reproducir = vi.spyOn(sonido, 'reproducir');

		await page.getByRole('button', { name: M.cocina.botonAnterior }).click();

		expect(reproducir).not.toHaveBeenCalled();
	});

	it('al empezar de nuevo suena nuevo', async () => {
		const id = await guardarReceta('Mezcla\nHornea');
		fijarUrl(id);
		montar();
		await page.getByRole('button', { name: M.cocina.botonSiguiente }).click();
		const reiniciar = page.getByRole('button', { name: M.cocina.botonReiniciar });
		await expect.element(reiniciar).toBeInTheDocument();
		const reproducir = vi.spyOn(sonido, 'reproducir');

		await reiniciar.click();

		expect(reproducir).toHaveBeenCalledExactlyOnceWith('nuevo');
	});

	it('cambiar la cantidad reproduce calculado', async () => {
		const id = await guardarReceta('Mezcla');
		fijarUrl(id);
		montar();
		const reproducir = vi.spyOn(sonido, 'reproducir');

		await page.getByRole('combobox', { name: M.recetas.cantidadTandaLeyenda }).selectOptions('2');

		expect(reproducir).toHaveBeenCalledExactlyOnceWith('calculado');
	});

	it('calcular otra cantidad válida reproduce calculado y la inválida reproduce error', async () => {
		const id = await guardarReceta('Mezcla');
		fijarUrl(id);
		montar();
		await page
			.getByRole('combobox', { name: M.recetas.cantidadTandaLeyenda })
			.selectOptions('otra');
		const reproducir = vi.spyOn(sonido, 'reproducir');

		await page.getByLabelText(M.recetas.etiquetaTandasLibres).fill('0');
		await page.getByRole('button', { name: M.recetas.botonCalcularTandas }).click();
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('error');
		reproducir.mockClear();

		await page.getByLabelText(M.recetas.etiquetaTandasLibres).fill('2.5');
		await page.getByRole('button', { name: M.recetas.botonCalcularTandas }).click();
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('calculado');
	});
});
