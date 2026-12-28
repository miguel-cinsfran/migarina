import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible, obtenerAvisoVisible } from '$lib/a11y/avisar.svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import {
	agregarGastoDeReceta,
	agregarLinea,
	costoDeReceta,
	crearDecoracion,
	crearIngrediente,
	crearReceta,
	listarGastosDeReceta,
	marcarDecoracionDeReceta,
	obtenerAjustes
} from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { formatear } from '$lib/dominio/dinero';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import { sonido } from '$lib/sonido/sonido';
import Pagina from './+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' } }));
const conteo = vi.hoisted(() => ({ avisos: 0 }));
vi.mock('$app/state', () => ({ page: ruta }));
vi.mock('$lib/a11y/avisar.svelte', async (importOriginal) => {
	const original = await importOriginal<typeof import('$lib/a11y/avisar.svelte')>();
	return {
		...original,
		avisar: (mensaje: string, tipo?: 'exito' | 'error') => {
			conteo.avisos += 1;
			original.avisar(mensaje, tipo);
		}
	};
});

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];

function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
	return vista;
}

async function sembrarReceta(): Promise<string> {
	const harina = await crearIngrediente(undefined, {
		nombre: 'Harina',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 50000
	});
	const id = await crearReceta(undefined, {
		nombre: 'Alfajores',
		piezas: 12,
		recargoPorciento: null,
		preparacion: ''
	});
	await agregarLinea(undefined, id, harina, 800, 'g');
	return id;
}

async function sembrarTresExtras(id: string): Promise<string> {
	await agregarGastoDeReceta(undefined, id, 'Gas', 600, 'tanda', 1700000001000);
	await agregarGastoDeReceta(undefined, id, 'Bolsita', 50, 'pieza', 1700000002000);
	return crearDecoracion(undefined, { nombre: 'Crema', precioCentavos: 100 });
}

async function precioAnunciado(id: string): Promise<string> {
	const resumen = await costoDeReceta(undefined, id);
	const { moneda } = await obtenerAjustes();
	return M.recetas.anuncioPrecioPieza(formatear(resumen.precioPiezaCentavos!, moneda));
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
	conteo.avisos = 0;
	resetearSupresionAnuncioDeRuta();
	vi.restoreAllMocks();
	ruta.params.id = '';
});

describe('extras de una receta', () => {
	it('muestra los dos grupos vacíos y pasa axe', async () => {
		ruta.params.id = await sembrarReceta();
		montar();

		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Extras de Alfajores' }))
			.toBeInTheDocument();
		await expect
			.element(page.getByText('Empaque, decoración, gas: lo que cuesta y no es un ingrediente.'))
			.toBeInTheDocument();
		const titulos = [...document.querySelectorAll('h1, h2')].map((h) => h.textContent);
		expect(titulos).toEqual(['Extras de Alfajores', 'Guardados', 'Solo de esta receta']);
		await expect
			.element(page.getByText('Lo que se usa en varias recetas se guarda una vez y se marca aquí.'))
			.toBeInTheDocument();
		await expect.element(page.getByText('Ninguno agregado.')).toBeInTheDocument();
		await expect
			.element(page.getByRole('link', { name: 'Guardar un extra nuevo' }))
			.toHaveAttribute('href', '/decoraciones/nueva');
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('marcar un extra guardado avisa una vez con el precio nuevo sin mover el foco', async () => {
		const id = await sembrarReceta();
		await crearDecoracion(undefined, { nombre: 'Cinta', precioCentavos: 500 });
		ruta.params.id = id;
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar();

		const casilla = page.getByRole('checkbox', { name: 'Cinta, $5.00 por pieza' });
		await expect.element(casilla).toBeInTheDocument();
		await expect.element(page.getByText('Ninguno agregado.')).toBeInTheDocument();
		casilla.element().focus();
		await casilla.click();

		await esperar(() => expect(obtenerAvisoVisible()).not.toBeNull());
		const mensaje = M.recetas.anuncioExtraMarcado('Cinta', await precioAnunciado(id));
		expect(obtenerAvisoVisible()).toMatchObject({ mensaje, tipo: 'exito' });
		expect(conteo.avisos).toBe(1);
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('marcado');
		expect(document.activeElement).toBe(casilla.element());
	});

	it('desmarcar un extra guardado avisa y suena desmarcado', async () => {
		const id = await sembrarReceta();
		const cinta = await crearDecoracion(undefined, { nombre: 'Cinta', precioCentavos: 500 });
		await marcarDecoracionDeReceta(undefined, id, cinta, true);
		ruta.params.id = id;
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar();

		await page.getByRole('checkbox', { name: 'Cinta, $5.00 por pieza' }).click();

		await esperar(() => expect(obtenerAvisoVisible()).not.toBeNull());
		expect(obtenerAvisoVisible()).toMatchObject({
			mensaje: M.recetas.anuncioExtraQuitado('Cinta', await precioAnunciado(id)),
			tipo: 'exito'
		});
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('desmarcado');
	});

	it('agregar un extra propio avisa una vez con el precio nuevo y devuelve el foco', async () => {
		const id = await sembrarReceta();
		ruta.params.id = id;
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar();

		await page.getByRole('textbox', { name: 'Concepto' }).fill('Pasaje');
		await page.getByRole('textbox', { name: 'Monto' }).fill('6');
		await page.getByRole('button', { name: 'Agregar extra' }).click();

		await esperar(() => expect(obtenerAvisoVisible()).not.toBeNull());
		const mensaje = M.recetas.anuncioAgregadoExtra('Pasaje', await precioAnunciado(id));
		expect(obtenerAvisoVisible()).toMatchObject({ mensaje, tipo: 'exito' });
		expect(conteo.avisos).toBe(1);
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('agregado');
		expect(document.activeElement).toBe(document.getElementById('gasto-concepto'));
		expect((await listarGastosDeReceta(undefined, id))[0]).toMatchObject({
			concepto: 'Pasaje',
			montoCentavos: 600,
			cada: 'tanda'
		});
	});

	it('guardar el cambio de un extra actualiza la base y avisa con el precio nuevo', async () => {
		const id = await sembrarReceta();
		const gastoId = await agregarGastoDeReceta(undefined, id, 'Gas', 1500, 'tanda');
		ruta.params.id = id;
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar();

		await page.getByRole('button', { name: 'Gas, $15.00 por tanda' }).click();
		await page.getByLabelText('Concepto').first().fill('Bolsita');
		await page.getByLabelText('Monto').first().fill('3');
		await page.getByRole('radio', { name: 'Por cada pieza' }).first().click();
		await page.getByRole('button', { name: 'Guardar cambios' }).click();

		await esperar(() => expect(obtenerAvisoVisible()).not.toBeNull());
		const gastos = await listarGastosDeReceta(undefined, id);
		expect(gastos.map((gasto) => gasto.id)).toEqual([gastoId]);
		expect(gastos[0]).toMatchObject({
			concepto: 'Bolsita',
			montoCentavos: 300,
			cada: 'pieza'
		});
		expect(obtenerAvisoVisible()).toMatchObject({
			mensaje: M.recetas.anuncioCambiadoExtra('Bolsita', '$3.00', await precioAnunciado(id)),
			tipo: 'exito'
		});
		expect(reproducir.mock.calls.map(([evento]) => evento)).toEqual(['abrir', 'guardado']);
	});

	it('quitar un extra propio avisa y suena quitado', async () => {
		const id = await sembrarReceta();
		await agregarGastoDeReceta(undefined, id, 'Gas', 600, 'tanda');
		ruta.params.id = id;
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar();

		await page.getByRole('button', { name: 'Gas, $6.00 por tanda' }).click();
		await page.getByRole('button', { name: 'Quitar el extra Gas' }).click();

		await esperar(() => expect(obtenerAvisoVisible()).not.toBeNull());
		expect(obtenerAvisoVisible()).toMatchObject({
			mensaje: M.recetas.anuncioQuitadoExtra('Gas', await precioAnunciado(id)),
			tipo: 'exito'
		});
		expect(reproducir.mock.calls.map(([evento]) => evento)).toEqual(['abrir', 'quitado']);
	});

	it('suma los tres extras por tanda sin cambiar el precio y pasa axe con datos', async () => {
		const id = await sembrarReceta();
		const crema = await sembrarTresExtras(id);
		await marcarDecoracionDeReceta(undefined, id, crema, true);
		ruta.params.id = id;
		montar();

		await expect
			.element(page.getByRole('checkbox', { name: 'Crema, $1.00 por pieza' }))
			.toBeChecked();
		await expect
			.element(page.getByRole('button', { name: 'Gas, $6.00 por tanda' }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: 'Bolsita, $0.50 por pieza' }))
			.toBeInTheDocument();
		const resumen = await costoDeReceta(undefined, id);
		expect(resumen.gastosCc).toBe(120000);
		expect(resumen.decoracionesCc).toBe(120000);
		const { moneda } = await obtenerAjustes();
		expect(
			M.recetas.valorFilaExtras(
				3,
				formatear((resumen.gastosCc + resumen.decoracionesCc) / 100, moneda)
			)
		).toBe('3 extras, $24.00 por tanda');
		expect(resumen.precioPiezaCentavos).toBe(5300);
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('al volver de guardar un extra nuevo aparece en los guardados sin marcar', async () => {
		const id = await sembrarReceta();
		ruta.params.id = id;
		await crearDecoracion(undefined, { nombre: 'Betún', precioCentavos: 2500 });
		montar();

		const betun = page.getByRole('checkbox', { name: 'Betún, $25.00 por pieza' });
		await expect.element(betun).toBeInTheDocument();
		await expect.element(betun).not.toBeChecked();
	});
});
