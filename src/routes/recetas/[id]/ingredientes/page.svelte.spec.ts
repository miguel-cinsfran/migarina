import 'fake-indexeddb/auto';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible, obtenerAvisoVisible } from '$lib/a11y/avisar.svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import {
	agregarLinea,
	costoDeReceta,
	crearIngrediente,
	crearReceta,
	listarLineas,
	obtenerAjustes
} from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { formatear } from '$lib/dominio/dinero';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import { reproductorDeAudio } from '$lib/sonido/reproductor';
import { sonido } from '$lib/sonido/sonido';
import Pagina from './+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' } }));
vi.mock('$app/state', () => ({ page: ruta }));

const reproducir = vi.fn(async () => undefined);
const espiarCargar = () => vi.spyOn(reproductorDeAudio, 'cargar').mockReturnValue({ reproducir });
const vistas: ReturnType<typeof render>[] = [];

function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
	return vista;
}

beforeEach(() => {
	espiarCargar();
	sonido.habilitar(true);
});

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await db.recetas.clear();
	await db.lineasDeReceta.clear();
	await db.ingredientes.clear();
	await db.gastosDeReceta.clear();
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	reproducir.mockClear();
	ruta.params.id = '';
});

describe('ingredientes de receta', () => {
	it('guardar el cambio actualiza la base y avisa con el precio nuevo por pieza', async () => {
		const harina = await crearIngrediente(undefined, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 20000
		});
		const id = await crearReceta(undefined, {
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		const lineaId = await agregarLinea(undefined, id, harina, 600, 'g');
		ruta.params.id = id;
		montar();

		await page.getByRole('button', { name: 'Harina, 600 gramos' }).click();
		await page.getByLabelText('Cantidad').first().fill('0.65');
		await page.getByRole('combobox', { name: 'Unidad' }).first().selectOptions('kg');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();

		await esperar(() => expect(obtenerAvisoVisible()).not.toBeNull());
		const lineas = await listarLineas(undefined, id);
		expect(lineas.map((linea) => linea.id)).toEqual([lineaId]);
		expect(lineas[0]).toMatchObject({ cantidad: 0.65, unidad: 'kg' });
		const resumen = await costoDeReceta(undefined, id);
		const ajustes = await obtenerAjustes();
		const precio = M.recetas.anuncioPrecioPieza(
			formatear(resumen.precioPiezaCentavos!, ajustes.moneda)
		);
		expect(obtenerAvisoVisible()).toMatchObject({
			mensaje: M.recetas.anuncioCambiadaLinea('Harina', '0.65 kilos', precio),
			tipo: 'exito'
		});
		expect(reproducir).toHaveBeenCalled();
	});

	it('agregar 2.5 tazas guarda el peso propuesto en el ingrediente y avisa con palabras', async () => {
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
			preparacion: ''
		});
		ruta.params.id = id;
		montar();

		await page.getByRole('combobox', { name: M.recetas.etiquetaIngrediente }).selectOptions(harina);
		await page.getByLabelText(M.recetas.etiquetaCantidad).first().fill('2.5');
		await page
			.getByRole('combobox', { name: M.recetas.etiquetaUnidad })
			.first()
			.selectOptions('taza');
		await expect
			.element(page.getByLabelText('Cuánto pesa una taza de Harina, en gramos'))
			.toHaveValue('120');
		await page.getByRole('button', { name: M.recetas.botonAgregarIngrediente }).click();

		await esperar(() => expect(obtenerAvisoVisible()).not.toBeNull());
		const [linea] = await listarLineas(undefined, id);
		expect(linea).toMatchObject({ cantidad: 2.5, unidad: 'taza', familia: 'peso' });
		expect(await db.ingredientes.get(harina)).toMatchObject({ gramosPorTaza: 120 });
		const resumen = await costoDeReceta(undefined, id);
		expect(resumen.ingredientesCc).toBe(1500000);
		const ajustes = await obtenerAjustes();
		const precio = M.recetas.anuncioPrecioPieza(
			formatear(resumen.precioPiezaCentavos!, ajustes.moneda)
		);
		expect(obtenerAvisoVisible()).toMatchObject({
			mensaje: M.recetas.anuncioAgregadaLinea('Harina', '2 tazas y media', precio),
			tipo: 'exito'
		});
	});

	it('sin peso de taza marca el campo y lleva el foco sin guardar la línea', async () => {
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
			preparacion: ''
		});
		ruta.params.id = id;
		montar();

		await page.getByRole('combobox', { name: M.recetas.etiquetaIngrediente }).selectOptions(harina);
		await page.getByLabelText(M.recetas.etiquetaCantidad).first().fill('2');
		await page
			.getByRole('combobox', { name: M.recetas.etiquetaUnidad })
			.first()
			.selectOptions('taza');
		await page.getByLabelText('Cuánto pesa una taza de Harina, en gramos').fill('');
		await page.getByRole('button', { name: M.recetas.botonAgregarIngrediente }).click();

		await expect.element(page.getByText(M.comun.errorCantidadPositiva)).toBeInTheDocument();
		const campo = document.getElementById('peso-de-taza-de-linea')!;
		expect(campo.getAttribute('aria-invalid')).toBe('true');
		expect(document.activeElement).toBe(campo);
		expect(await listarLineas(undefined, id)).toEqual([]);
	});
});
