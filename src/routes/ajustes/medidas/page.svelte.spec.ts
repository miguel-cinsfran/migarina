import '../../../app.css';
import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { obtenerAvisoVisible, resetearAvisoVisible } from '$lib/a11y/avisar.svelte';
import { prepararLlegada, resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import AvisoVisible from '$lib/componentes/AvisoVisible.svelte';
import FormularioDeLinea from '$lib/componentes/FormularioDeLinea.svelte';
import LineasDeReceta from '$lib/componentes/LineasDeReceta.svelte';
import {
	agregarLinea,
	crearIngrediente,
	crearReceta,
	guardarAjustes,
	obtenerAjustes
} from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { MEDIDAS_DE_FABRICA } from '$lib/dominio/medidas';
import { M } from '$lib/mensajes/ui';
import { reiniciarVolver } from '$lib/navegacion/atras-pantalla';
import { consumirMarcaVolver } from '$lib/navegacion/transicion';
import { esperar } from '$lib/pruebas/esperar';
import Pagina from './+page.svelte';

const dobles = vi.hoisted(() => ({
	anunciarConFocoQuieto: vi.fn(),
	anunciarAssertive: vi.fn()
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarConFocoQuieto: dobles.anunciarConFocoQuieto,
	anunciarAssertive: dobles.anunciarAssertive,
	hayAvisoEnEspera: () => false
}));

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: Awaited<ReturnType<typeof render>>[] = [];

async function montar() {
	await db.open();
	vistas.push(render(Pagina));
	vistas.push(render(AvisoVisible));
	await esperar(() =>
		expect(page.getByLabelText(M.medidas.etiquetaTazaMl).element()).toHaveValue(
			String(MEDIDAS_DE_FABRICA.tazaMl)
		)
	);
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	resetearAvisoVisible();
	prepararLlegada(null);
	resetearSupresionAnuncioDeRuta();
	reiniciarVolver();
	consumirMarcaVolver();
	await db.open();
	await guardarAjustes(db, { medidas: MEDIDAS_DE_FABRICA });
	await db.ingredientes.clear();
	await db.recetas.clear();
	await db.lineasDeReceta.clear();
	dobles.anunciarConFocoQuieto.mockClear();
	dobles.anunciarAssertive.mockClear();
});

describe('pantalla de medidas', () => {
	it('muestra Volver, el título, el grupo, los tres campos y los dos botones', async () => {
		await montar();

		await expect
			.element(page.getByRole('button', { name: M.comun.volverA(M.barra.nombres.ajustes) }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('heading', { level: 1, name: M.medidas.titulo }))
			.toBeInTheDocument();
		await expect.element(page.getByText(M.medidas.leyendaUso)).toBeInTheDocument();
		for (const etiqueta of [M.medidas.opcionGramos, M.medidas.opcionTazas, M.medidas.opcionAmbas]) {
			await expect.element(page.getByRole('radio', { name: etiqueta })).toBeInTheDocument();
		}
		await expect.element(page.getByLabelText(M.medidas.etiquetaCucharadaMl)).toBeInTheDocument();
		await expect.element(page.getByLabelText(M.medidas.etiquetaCucharaditaMl)).toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: M.medidas.botonFabrica }))
			.toBeInTheDocument();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('guarda la opción y avisa una sola vez con la cuenta de recetas que cambiaron', async () => {
		const leche = await crearIngrediente(db, {
			nombre: 'Leche',
			familia: 'volumen',
			cantidadBase: 1000,
			precioCentavos: 10000
		});
		const harina = await crearIngrediente(db, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 5000,
			gramosPorTaza: 120
		});
		const conTazas = await crearReceta(db, {
			nombre: 'Con tazas',
			piezas: 4,
			recargoPorciento: 50,
			preparacion: ''
		});
		const sinTazas = await crearReceta(db, {
			nombre: 'Sin tazas',
			piezas: 4,
			recargoPorciento: 50,
			preparacion: ''
		});
		await agregarLinea(db, conTazas, leche, 2, 'taza');
		await agregarLinea(db, sinTazas, harina, 200, 'g');
		await montar();

		await page.getByRole('radio', { name: M.medidas.opcionTazas }).click();
		await page.getByLabelText(M.medidas.etiquetaTazaMl).fill('250');
		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();

		const aviso = 'Cambios guardados. Cambia el costo de 1 receta.';
		await esperar(() => expect(obtenerAvisoVisible()?.mensaje).toBe(aviso));
		expect(dobles.anunciarConFocoQuieto).toHaveBeenCalledTimes(1);
		expect(dobles.anunciarConFocoQuieto).toHaveBeenCalledWith(aviso);
		expect(dobles.anunciarAssertive).not.toHaveBeenCalled();
		expect(page.getByText(aviso).elements()).toHaveLength(1);
		expect((await obtenerAjustes(db)).medidas).toEqual({
			tazaMl: 250,
			cucharadaMl: 15,
			cucharaditaMl: 5,
			uso: 'tazas'
		});
	});

	it('las medidas de fábrica reponen los campos, conservan la opción y avisan sin cambiar el foco', async () => {
		await montar();

		await page.getByRole('radio', { name: M.medidas.opcionGramos }).click();
		await page.getByLabelText(M.medidas.etiquetaTazaMl).fill('300');
		await page.getByLabelText(M.medidas.etiquetaCucharadaMl).fill('20');
		const boton = page.getByRole('button', { name: M.medidas.botonFabrica });
		await boton.click();

		await esperar(() => expect(obtenerAvisoVisible()?.mensaje).toBe(M.ajustes.cambiosGuardados));
		expect(dobles.anunciarConFocoQuieto).toHaveBeenCalledTimes(1);
		expect(dobles.anunciarConFocoQuieto).toHaveBeenCalledWith(M.ajustes.cambiosGuardados);
		expect(page.getByLabelText(M.medidas.etiquetaTazaMl).element()).toHaveValue('240');
		expect(page.getByLabelText(M.medidas.etiquetaCucharadaMl).element()).toHaveValue('15');
		expect(page.getByLabelText(M.medidas.etiquetaCucharaditaMl).element()).toHaveValue('5');
		await expect.element(page.getByRole('radio', { name: M.medidas.opcionGramos })).toBeChecked();
		expect(document.activeElement).toBe(boton.element());
		expect((await obtenerAjustes(db)).medidas).toEqual({ ...MEDIDAS_DE_FABRICA, uso: 'gramos' });
	});

	it('elegir solo tazas cambia las unidades que se ofrecen al agregar una línea', async () => {
		const harina = await crearIngrediente(db, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 5000
		});
		await montar();
		await page.getByRole('radio', { name: M.medidas.opcionTazas }).click();
		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();
		await esperar(async () => expect((await obtenerAjustes(db)).medidas?.uso).toBe('tazas'));
		for (const vista of vistas.splice(0)) await vista.unmount();

		vistas.push(
			render(FormularioDeLinea, {
				ingredientes: await db.ingredientes.toArray(),
				uso: (await obtenerAjustes(db)).medidas?.uso,
				onAgregado: () => undefined
			})
		);
		await page
			.getByRole('combobox', { name: M.recetas.etiquetaIngrediente, exact: true })
			.selectOptions(harina);

		const unidades = [...document.querySelectorAll('#unidad-de-linea option')].map(
			(opcion) => (opcion as HTMLOptionElement).value
		);
		expect(unidades).toEqual(['taza', 'cucharada', 'cucharadita']);
	});

	it('con tazas y cucharadas una línea vieja en gramos se sigue pudiendo corregir en gramos', async () => {
		const harina = await crearIngrediente(db, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 5000,
			gramosPorTaza: 120
		});
		const receta = await crearReceta(db, {
			nombre: 'Galletas',
			piezas: 4,
			recargoPorciento: 50,
			preparacion: ''
		});
		await agregarLinea(db, receta, harina, 200, 'g');
		await montar();
		await page.getByRole('radio', { name: M.medidas.opcionTazas }).click();
		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();
		await esperar(async () => expect((await obtenerAjustes(db)).medidas?.uso).toBe('tazas'));
		for (const vista of vistas.splice(0)) await vista.unmount();

		const onCambiar = vi.fn();
		vistas.push(
			render(LineasDeReceta, {
				lineas: [
					{
						id: 'linea-vieja',
						ingredienteId: harina,
						nombre: 'Harina',
						familia: 'peso',
						gramosPorTaza: 120,
						cantidad: 200,
						unidad: 'g'
					}
				],
				uso: (await obtenerAjustes(db)).medidas?.uso,
				onCambiar,
				onQuitar: () => undefined,
				onEnfocarAgregar: () => undefined
			})
		);
		await page.getByRole('button', { name: 'Harina, 200 gramos' }).click();
		const selector = document.getElementById('unidad-linea-vieja');
		expect(
			[...(selector?.querySelectorAll('option') ?? [])].map(
				(opcion) => (opcion as HTMLOptionElement).value
			)
		).toEqual(['taza', 'cucharada', 'cucharadita', 'g']);
		expect((selector as HTMLSelectElement).value).toBe('g');
		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();

		expect(onCambiar).toHaveBeenCalledWith('linea-vieja', 200, 'g');
	});
});
