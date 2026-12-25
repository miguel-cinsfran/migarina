import 'fake-indexeddb/auto';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible } from '$lib/a11y/avisar.svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import { agregarLinea, crearIngrediente, crearMercancia, crearReceta } from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import { sonido } from '$lib/sonido/sonido';
import PaginaIngrediente from './ingredientes/[id]/+page.svelte';
import PaginaMercancia from './mercancias/[id]/+page.svelte';
import PaginaMercado from './mercado/+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' } }));
vi.mock('$app/state', () => ({ page: ruta }));

const compartir = vi.hoisted(() =>
	vi.fn(async (): Promise<'copiado' | 'compartido' | 'cancelado' | 'fallo'> => 'copiado')
);
vi.mock('$lib/interfaz/compartir', () => ({ compartirTexto: compartir }));

const vistas: ReturnType<typeof render>[] = [];

function montar(Pagina: Parameters<typeof render>[0]) {
	vistas.push(render(Pagina));
}

async function sembrarIngrediente(): Promise<string> {
	return crearIngrediente(undefined, {
		nombre: 'Harina',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 10000
	});
}

async function sembrarMercancia(): Promise<string> {
	return crearMercancia(undefined, 'Platos', null);
}

async function sembrarMercado() {
	const ingredienteId = await sembrarIngrediente();
	const recetaId = await crearReceta(undefined, {
		nombre: 'Galletas',
		piezas: 12,
		recargoPorciento: null,
		preparacion: ''
	});
	await agregarLinea(undefined, recetaId, ingredienteId, 500, 'g');
}

beforeEach(() => {
	sonido.habilitar(true);
});

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	localStorage.clear();
	await Promise.all([
		db.ingredientes.clear(),
		db.cambiosDePrecio.clear(),
		db.mercancias.clear(),
		db.compras.clear(),
		db.gastosDeCompra.clear(),
		db.recetas.clear(),
		db.lineasDeReceta.clear()
	]);
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	compartir.mockReset();
	compartir.mockResolvedValue('copiado');
	vi.restoreAllMocks();
	ruta.params.id = '';
});

describe('sonidos del formulario de anotar en la ficha de ingrediente', () => {
	it('abrir reproduce abrir y cancelar reproduce cancelar', async () => {
		ruta.params.id = await sembrarIngrediente();
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar(PaginaIngrediente);

		await page.getByRole('button', { name: M.ingredientes.anotarPrecio }).click();
		expect(reproducir).toHaveBeenCalledWith('abrir');

		await page.getByRole('button', { name: M.comun.botonCancelar }).click();
		expect(reproducir).toHaveBeenCalledWith('cancelar');
	});

	it('al guardar reproduce guardado y no cancelar', async () => {
		ruta.params.id = await sembrarIngrediente();
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar(PaginaIngrediente);

		await page.getByRole('button', { name: M.ingredientes.anotarPrecio }).click();
		await page.getByLabelText(M.ingredientes.etiquetaPrecio).fill('650');
		await page.getByRole('button', { name: M.ingredientes.botonGuardarPrecio }).click();

		await esperar(() => expect(reproducir).toHaveBeenCalledWith('guardado'));
		expect(reproducir.mock.calls.map(([evento]) => evento)).not.toContain('cancelar');
	});
});

describe('sonidos del formulario de anotar en la ficha de mercancía', () => {
	it('abrir reproduce abrir y cancelar reproduce cancelar', async () => {
		ruta.params.id = await sembrarMercancia();
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar(PaginaMercancia);

		await page.getByRole('button', { name: M.mercancias.anotarCompra }).click();
		expect(reproducir).toHaveBeenCalledWith('abrir');

		await page.getByRole('button', { name: M.comun.botonCancelar }).click();
		expect(reproducir).toHaveBeenCalledWith('cancelar');
	});

	it('al guardar reproduce guardado y no cancelar', async () => {
		ruta.params.id = await sembrarMercancia();
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar(PaginaMercancia);

		await page.getByRole('button', { name: M.mercancias.anotarCompra }).click();
		await page.getByLabelText(M.mercancias.etiquetaCantidad).fill('10');
		await page.getByLabelText(M.mercancias.etiquetaPrecio).fill('15');
		await page.getByRole('button', { name: M.mercancias.botonGuardarCompra }).click();

		await esperar(() => expect(reproducir).toHaveBeenCalledWith('guardado'));
		expect(reproducir.mock.calls.map(([evento]) => evento)).not.toContain('cancelar');
	});
});

describe('sonidos del mercado', () => {
	it('calcular reproduce calculado', async () => {
		await sembrarMercado();
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar(PaginaMercado);

		await page.getByLabelText(M.mercado.etiquetaTandasDe('Galletas')).fill('1');
		await page.getByRole('button', { name: M.mercado.botonCalcular }).click();

		await esperar(() => expect(reproducir).toHaveBeenCalledWith('calculado'));
	});

	it.each(['copiado', 'compartido'] as const)(
		'compartir con resultado %s reproduce compartido',
		async (resultado) => {
			await sembrarMercado();
			compartir.mockResolvedValue(resultado);
			const reproducir = vi.spyOn(sonido, 'reproducir');
			montar(PaginaMercado);

			await page.getByLabelText(M.mercado.etiquetaTandasDe('Galletas')).fill('1');
			await page.getByRole('button', { name: M.mercado.botonCalcular }).click();
			await page.getByRole('button', { name: M.mercado.botonCompartir }).click();

			await esperar(() => expect(reproducir).toHaveBeenCalledWith('compartido'));
		}
	);

	it('compartir con fallo reproduce error y no compartido', async () => {
		await sembrarMercado();
		compartir.mockResolvedValue('fallo');
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar(PaginaMercado);

		await page.getByLabelText(M.mercado.etiquetaTandasDe('Galletas')).fill('1');
		await page.getByRole('button', { name: M.mercado.botonCalcular }).click();
		await page.getByRole('button', { name: M.mercado.botonCompartir }).click();

		await esperar(() => expect(reproducir).toHaveBeenCalledWith('error'));
		expect(reproducir.mock.calls.map(([evento]) => evento)).not.toContain('compartido');
	});
});
