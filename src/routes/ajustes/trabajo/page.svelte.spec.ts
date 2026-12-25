import '../../../app.css';
import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible } from '$lib/a11y/avisar.svelte';
import AvisoVisible from '$lib/componentes/AvisoVisible.svelte';
import { db } from '$lib/datos/db';
import { guardarAjustes, obtenerAjustes } from '$lib/datos/consultas';
import { M } from '$lib/mensajes/ui';
import { reiniciarVolver } from '$lib/navegacion/atras-pantalla';
import { consumirMarcaVolver } from '$lib/navegacion/transicion';
import { esperar } from '$lib/pruebas/esperar';
import Pagina from './+page.svelte';

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: Awaited<ReturnType<typeof render>>[] = [];

async function montar(porHoraEsperado = '') {
	await db.open();
	vistas.push(render(Pagina));
	vistas.push(await render(AvisoVisible));
	await esperar(() =>
		expect(page.getByLabelText('Cuánto quieres ganar por hora').element()).toHaveValue(
			porHoraEsperado
		)
	);
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	limpiarAvisoVisible();
	reiniciarVolver();
	consumirMarcaVolver();
	await guardarAjustes(db, { trabajo: undefined });
});

describe('pantalla de trabajo y gastos fijos', () => {
	it('muestra Volver, el título, la descripción y los tres campos sin dato guardado', async () => {
		await montar();

		await expect
			.element(page.getByRole('button', { name: M.comun.volverA(M.barra.nombres.ajustes) }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('heading', { level: 1, name: M.ajustes.trabajoTitulo }))
			.toBeInTheDocument();
		await expect
			.element(page.getByText('Se suma al costo de las recetas que dicen cuántos minutos llevan.'))
			.toBeInTheDocument();
		await expect.element(page.getByLabelText('Cuánto quieres ganar por hora')).toBeInTheDocument();
		await expect.element(page.getByLabelText('Gastos fijos del mes')).toBeInTheDocument();
		await expect.element(page.getByLabelText('Horas de trabajo al mes')).toBeInTheDocument();
		expect(document.body.textContent).not.toContain('Una hora cuesta');
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('muestra cuánto cuesta una hora y avisa una vez al guardar sin mover el foco', async () => {
		await guardarAjustes(db, {
			trabajo: { porHoraCentavos: 5000, gastosDelMesCentavos: 50000, horasDelMes: 50 }
		});
		await montar('50.00');
		await expect.element(page.getByText('Una hora cuesta $60.00.')).toBeInTheDocument();

		await page.getByLabelText('Cuánto quieres ganar por hora').fill('60.00');
		await page.getByLabelText('Gastos fijos del mes').fill('600.00');
		await page.getByLabelText('Horas de trabajo al mes').fill('60');
		const boton = page.getByRole('button', { name: M.comun.botonGuardarCambios });
		await boton.click();

		await expect
			.element(page.getByText('Cambios guardados. Una hora cuesta $70.00.'))
			.toBeInTheDocument();
		await expect.element(page.getByText('Una hora cuesta $70.00.')).toBeInTheDocument();
		expect(document.activeElement).toBe(boton.element());
		expect((await obtenerAjustes(db)).trabajo).toEqual({
			porHoraCentavos: 6000,
			gastosDelMesCentavos: 60000,
			horasDelMes: 60
		});
	});

	it('guardar todo vacío borra el dato', async () => {
		await guardarAjustes(db, {
			trabajo: { porHoraCentavos: 6000, gastosDelMesCentavos: 60000, horasDelMes: 60 }
		});
		await montar('60.00');

		await page.getByLabelText('Cuánto quieres ganar por hora').fill('');
		await page.getByLabelText('Gastos fijos del mes').fill('');
		await page.getByLabelText('Horas de trabajo al mes').fill('');
		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();

		await expect.element(page.getByText('Cambios guardados.', { exact: true })).toBeInTheDocument();
		await esperar(async () => expect((await obtenerAjustes(db)).trabajo).toBeUndefined());
		expect(document.body.textContent).not.toContain('Una hora cuesta');
	});

	it('con gastos y sin horas no guarda y enfoca el error en las horas', async () => {
		await montar();
		await page.getByLabelText('Gastos fijos del mes').fill('600.00');
		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();

		await expect
			.element(page.getByText('Escribe cuántas horas trabajas al mes'))
			.toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('horas-del-mes'));
		expect((await obtenerAjustes(db)).trabajo).toBeUndefined();
	});
});
