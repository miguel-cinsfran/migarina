import 'fake-indexeddb/auto';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible } from '$lib/a11y/avisar.svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import {
	agregarGastoDeReceta,
	agregarLinea,
	crearDecoracion,
	crearIngrediente,
	crearReceta
} from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import { sonido } from '$lib/sonido/sonido';
import PaginaReceta from './recetas/[id]/+page.svelte';
import PaginaExtras from './recetas/[id]/extras/+page.svelte';
import PaginaIngredientes from './recetas/[id]/ingredientes/+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' } }));
vi.mock('$app/state', () => ({ page: ruta }));
vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

const vistas: ReturnType<typeof render>[] = [];

function montar(Pagina: Parameters<typeof render>[0]) {
	vistas.push(render(Pagina));
}

async function sembrarReceta(): Promise<{ recetaId: string; ingredienteId: string }> {
	const ingredienteId = await crearIngrediente(undefined, {
		nombre: 'Harina',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 10000
	});
	const recetaId = await crearReceta(undefined, {
		nombre: 'Galletas',
		piezas: 12,
		recargoPorciento: null,
		preparacion: ''
	});
	ruta.params.id = recetaId;
	return { recetaId, ingredienteId };
}

beforeEach(() => {
	sonido.habilitar(true);
});

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await Promise.all([
		db.recetas.clear(),
		db.lineasDeReceta.clear(),
		db.ingredientes.clear(),
		db.gastosDeReceta.clear(),
		db.decoraciones.clear(),
		db.decoracionesDeReceta.clear()
	]);
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	vi.restoreAllMocks();
	ruta.params.id = '';
});

describe('sonidos de los extras de receta', () => {
	it('agregar un extra reproduce agregado', async () => {
		const { recetaId } = await sembrarReceta();
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar(PaginaExtras);

		await page.getByLabelText(M.comun.etiquetaConcepto).fill('Bolsita');
		await page.getByLabelText(M.comun.etiquetaMonto).first().fill('3');
		await page.getByRole('button', { name: M.recetas.botonAgregarExtra }).click();

		await esperar(() => expect(reproducir).toHaveBeenCalledWith('agregado'));
		expect(await db.gastosDeReceta.where('recetaId').equals(recetaId).count()).toBe(1);
	});

	it('cambiar un extra reproduce guardado', async () => {
		const { recetaId } = await sembrarReceta();
		await agregarGastoDeReceta(undefined, recetaId, 'Gas', 1500, 'tanda');
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar(PaginaExtras);

		await page
			.getByRole('button', { name: M.recetas.gastoEnLista('Gas', '$15.00', 'tanda') })
			.click();
		await page.getByLabelText(M.comun.etiquetaConcepto).first().fill('Bolsita');
		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();

		await esperar(() => expect(reproducir).toHaveBeenCalledWith('guardado'));
	});
});

describe('sonidos de los ingredientes de receta', () => {
	it('agregar una línea reproduce agregado', async () => {
		const { ingredienteId } = await sembrarReceta();
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar(PaginaIngredientes);

		await page
			.getByRole('combobox', { name: M.recetas.etiquetaIngrediente })
			.selectOptions(ingredienteId);
		await page.getByLabelText(M.recetas.etiquetaCantidad).first().fill('500');
		await page.getByRole('button', { name: M.recetas.botonAgregarIngrediente }).click();

		await esperar(() => expect(reproducir).toHaveBeenCalledWith('agregado'));
	});

	it('cambiar una línea reproduce guardado', async () => {
		const { recetaId, ingredienteId } = await sembrarReceta();
		const lineaId = await agregarLinea(undefined, recetaId, ingredienteId, 500, 'g');
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar(PaginaIngredientes);

		await page.getByRole('button', { name: M.recetas.linea('Harina', '500 gramos') }).click();
		await page.getByLabelText(M.recetas.etiquetaCantidad).first().fill('0.65');
		await page
			.getByRole('combobox', { name: M.recetas.etiquetaUnidad })
			.first()
			.selectOptions('kg');
		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();

		await esperar(() => expect(reproducir).toHaveBeenCalledWith('guardado'));
		expect((await db.lineasDeReceta.get(lineaId))?.cantidad).toBe(0.65);
	});
});

describe('sonido de los extras guardados de receta', () => {
	it('marcar reproduce marcado y desmarcar reproduce desmarcado', async () => {
		await sembrarReceta();
		await crearDecoracion(undefined, { nombre: 'Cinta', precioCentavos: 500 });
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar(PaginaExtras);

		const casilla = page.getByRole('checkbox', { name: /Cinta/ });
		await expect.element(casilla).toBeInTheDocument();
		await casilla.click();
		await esperar(() => expect(reproducir).toHaveBeenCalledWith('marcado'));

		await casilla.click();
		await esperar(() => expect(reproducir).toHaveBeenCalledWith('desmarcado'));
		expect(reproducir.mock.calls.map(([evento]) => evento)).not.toContain('guardado');
		expect(reproducir.mock.calls.map(([evento]) => evento)).not.toContain('quitado');
	});
});

describe('sonidos de la ficha de receta', () => {
	it('duplicar reproduce duplicado', async () => {
		await sembrarReceta();
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar(PaginaReceta);

		await page.getByRole('button', { name: M.recetas.botonDuplicar }).click();

		await esperar(() => expect(reproducir).toHaveBeenCalledWith('duplicado'));
	});
});
