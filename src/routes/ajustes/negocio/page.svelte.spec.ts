import '../../../app.css';
import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible, obtenerAvisoVisible } from '$lib/a11y/avisar.svelte';
import AvisoVisible from '$lib/componentes/AvisoVisible.svelte';
import { guardarAjustes, obtenerAjustes } from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import { reiniciarVolver } from '$lib/navegacion/atras-pantalla';
import { consumirMarcaVolver } from '$lib/navegacion/transicion';
import { esperar } from '$lib/pruebas/esperar';
import { sonido } from '$lib/sonido/sonido';
import Pagina from './+page.svelte';

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: Awaited<ReturnType<typeof render>>[] = [];

async function montar() {
	await db.open();
	vistas.push(render(Pagina));
	vistas.push(await render(AvisoVisible));
	await esperar(() =>
		expect(
			page.getByRole('textbox', { name: M.ajustes.etiquetaNombreNegocio }).element()
		).toBeInTheDocument()
	);
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	limpiarAvisoVisible();
	reiniciarVolver();
	consumirMarcaVolver();
	await db.open();
	await guardarAjustes(db, { negocio: undefined });
});

describe('pantalla de tu negocio', () => {
	it('muestra el título, la descripción y el estado de entrada sin datos', async () => {
		await montar();

		await expect
			.element(page.getByRole('button', { name: M.comun.volverA(M.barra.nombres.ajustes) }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('heading', { level: 1, name: M.ajustes.negocioTitulo }))
			.toBeInTheDocument();
		await expect.element(page.getByText(M.ajustes.negocioDescripcion)).toBeInTheDocument();
		await expect
			.element(page.getByRole('combobox', { name: M.ajustes.etiquetaPaisClientes }))
			.toHaveValue('MX');
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('guarda el nombre, cómo pagar y el país, y guarda el interruptor al tocarlo', async () => {
		await montar();

		await page.getByRole('textbox', { name: M.ajustes.etiquetaNombreNegocio }).fill('Dulces Abril');
		await page
			.getByRole('textbox', { name: M.ajustes.etiquetaComoPagar })
			.fill('Transferencia a la cuenta 1234');
		await page.getByRole('combobox', { name: M.ajustes.etiquetaPaisClientes }).selectOptions('PY');
		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();

		await esperar(async () =>
			expect((await obtenerAjustes(db)).negocio?.nombre).toBe('Dulces Abril')
		);
		expect((await obtenerAjustes(db)).negocio).toEqual({
			nombre: 'Dulces Abril',
			comoPagar: 'Transferencia a la cuenta 1234',
			pais: 'PY',
			otrosPaises: false
		});

		await page.getByRole('switch', { name: M.ajustes.interruptorOtrosPaises }).click();
		await esperar(async () => expect((await obtenerAjustes(db)).negocio?.otrosPaises).toBe(true));
		expect((await obtenerAjustes(db)).negocio?.nombre).toBe('Dulces Abril');
	});

	it('guarda nulo cuando el país elegido es el de la moneda', async () => {
		await montar();

		await page.getByRole('textbox', { name: M.ajustes.etiquetaNombreNegocio }).fill('Dulces Abril');
		await page.getByRole('textbox', { name: M.ajustes.etiquetaComoPagar }).fill('Transferencia');
		await page.getByRole('combobox', { name: M.ajustes.etiquetaPaisClientes }).selectOptions('PY');
		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();
		await esperar(async () => expect((await obtenerAjustes(db)).negocio?.pais).toBe('PY'));

		await page.getByRole('combobox', { name: M.ajustes.etiquetaPaisClientes }).selectOptions('MX');
		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();

		await esperar(async () => expect((await obtenerAjustes(db)).negocio?.pais).toBeNull());
		expect((await obtenerAjustes(db)).negocio).toEqual({
			nombre: 'Dulces Abril',
			comoPagar: 'Transferencia',
			pais: null,
			otrosPaises: false
		});
	});

	it('al tocar el interruptor guarda con sonido y sin aviso, y Guardar cambios sí avisa', async () => {
		await montar();
		const reproducir = vi.spyOn(sonido, 'reproducir');

		await page.getByRole('switch', { name: M.ajustes.interruptorOtrosPaises }).click();
		await esperar(async () => expect((await obtenerAjustes(db)).negocio?.otrosPaises).toBe(true));
		expect(obtenerAvisoVisible()).toBeNull();
		expect(reproducir).toHaveBeenCalledWith('ajuste');

		reproducir.mockClear();
		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();
		await expect
			.element(page.getByText(M.ajustes.cambiosGuardados, { exact: true }))
			.toBeInTheDocument();
		expect(obtenerAvisoVisible()?.mensaje).toBe(M.ajustes.cambiosGuardados);
		expect(reproducir).toHaveBeenCalledWith('ajuste');
		reproducir.mockRestore();
	});
});
