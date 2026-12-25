import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible, obtenerAvisoVisible } from '$lib/a11y/avisar.svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import { agregarLinea, crearIngrediente, crearReceta } from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { guardarListaGuardada, leerListaGuardada } from '$lib/mercado/lista-guardada';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import { sonido } from '$lib/sonido/sonido';
import Pagina from './+page.svelte';

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];

async function sembrar() {
	const harina = await crearIngrediente(undefined, {
		nombre: 'Harina',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 3000
	});
	const pan = await crearReceta(undefined, {
		nombre: 'Pan',
		piezas: 10,
		recargoPorciento: null,
		preparacion: ''
	});
	await agregarLinea(undefined, pan, harina, 500, 'g');
	return { harina, pan };
}

function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	localStorage.clear();
	await Promise.all([db.recetas.clear(), db.lineasDeReceta.clear(), db.ingredientes.clear()]);
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	vi.restoreAllMocks();
});

describe('Lo que ya hay', () => {
	it('dice que no hay una lista empezada cuando no hay lista guardada', async () => {
		montar();

		await expect
			.element(page.getByRole('button', { name: M.comun.volverA(M.mercado.titulo) }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('heading', { level: 1, name: M.mercado.tituloEnCasa }))
			.toBeInTheDocument();
		await expect.element(page.getByText(M.mercado.sinListaEmpezada)).toBeInTheDocument();
		expect(page.getByRole('textbox', { name: 'Harina, en gramos' }).elements()).toEqual([]);
	});

	it('trae lo escrito, permite más de lo necesario y guarda con el aviso', async () => {
		const { harina, pan } = await sembrar();
		guardarListaGuardada({
			tandas: { [pan]: '3' },
			mercancias: [],
			enCasa: { [harina]: 200 },
			marcados: {}
		});
		montar();

		const campo = page.getByRole('textbox', { name: 'Harina, en gramos' });
		await expect.element(campo).toHaveValue('200');
		await expect.element(page.getByText('Hacen falta 1.5 kilos.')).toBeInTheDocument();
		const reproducir = vi.spyOn(sonido, 'reproducir');
		await campo.fill('2500');
		await page.getByRole('button', { name: M.mercado.botonGuardar }).click();

		await esperar(() => expect(leerListaGuardada()?.enCasa).toEqual({ [harina]: 2500 }));
		expect(obtenerAvisoVisible()?.mensaje).toBe(M.mercado.avisoListaActualizada);
		expect(reproducir).toHaveBeenCalledWith('guardado');
	});

	it('permite poner cero', async () => {
		const { harina, pan } = await sembrar();
		guardarListaGuardada({
			tandas: { [pan]: '3' },
			mercancias: [],
			enCasa: { [harina]: 200 },
			marcados: {}
		});
		montar();

		await page.getByRole('textbox', { name: 'Harina, en gramos' }).fill('0');
		await page.getByRole('button', { name: M.mercado.botonGuardar }).click();

		await esperar(() => expect(leerListaGuardada()?.enCasa).toEqual({ [harina]: 0 }));
	});

	it('enfoca el campo inválido y no guarda', async () => {
		const { harina, pan } = await sembrar();
		guardarListaGuardada({
			tandas: { [pan]: '3' },
			mercancias: [],
			enCasa: { [harina]: 200 },
			marcados: {}
		});
		montar();

		const reproducir = vi.spyOn(sonido, 'reproducir');
		await page.getByRole('textbox', { name: 'Harina, en gramos' }).fill('no');
		await page.getByRole('button', { name: M.mercado.botonGuardar }).click();

		const campo = page.getByRole('textbox', { name: 'Harina, en gramos' }).element();
		expect(document.activeElement).toBe(campo);
		expect(campo.getAttribute('aria-invalid')).toBe('true');
		expect(reproducir).toHaveBeenCalledWith('error');
		expect(leerListaGuardada()?.enCasa).toEqual({ [harina]: 200 });
	});

	it('dice que la lista no lleva ingredientes cuando solo tiene mercancías', async () => {
		guardarListaGuardada({
			tandas: {},
			mercancias: [{ refId: 'tuppers', nombre: 'Tuppers', cantidad: 3 }],
			enCasa: {},
			marcados: {}
		});
		montar();

		await expect.element(page.getByText(M.mercado.sinIngredientesEnCasa)).toBeInTheDocument();
		expect(page.getByText(M.mercado.sinListaEmpezada).elements()).toEqual([]);
	});

	it('no tiene violaciones de accesibilidad', async () => {
		const { harina, pan } = await sembrar();
		guardarListaGuardada({
			tandas: { [pan]: '3' },
			mercancias: [],
			enCasa: { [harina]: 200 },
			marcados: {}
		});
		montar();

		await expect
			.element(page.getByRole('textbox', { name: 'Harina, en gramos' }))
			.toBeInTheDocument();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
