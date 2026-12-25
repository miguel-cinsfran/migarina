import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import { sonido } from '$lib/sonido/sonido';
import CantidadAPreparar from './CantidadAPreparar.svelte';

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];

function montar(tandas: number, alCambiar = vi.fn()) {
	vistas.push(render(CantidadAPreparar, { tandas, alCambiar }));
	return { alCambiar };
}

afterEach(() => {
	for (const vista of vistas.splice(0)) vista.unmount();
	vi.restoreAllMocks();
});

describe('CantidadAPreparar', () => {
	it('ofrece las cuatro opciones en un desplegable con su etiqueta asociada', async () => {
		const { alCambiar } = montar(1);
		const selector = page.getByRole('combobox', { name: M.recetas.cantidadTandaLeyenda });
		await expect.element(selector).toBeInTheDocument();
		const elemento = selector.element() as HTMLSelectElement;
		const etiqueta = document.getElementById('cantidad-a-preparar-etiqueta');
		expect(etiqueta).toBeTruthy();
		expect(etiqueta?.getAttribute('for')).toBe('cantidad-a-preparar');
		expect(etiqueta?.getAttribute('aria-hidden')).toBe('true');
		expect(elemento.getAttribute('aria-labelledby')).toBe('cantidad-a-preparar-etiqueta');
		expect([...elemento.options].map((opcion) => opcion.textContent)).toEqual([
			M.recetas.cantidadMedia,
			M.recetas.cantidadUna,
			M.recetas.cantidadDoble,
			M.recetas.cantidadOtra
		]);
		expect(elemento.value).toBe('1');
		expect(alCambiar).not.toHaveBeenCalled();
	});

	it('al elegir El doble avisa la cantidad nueva y deja el foco en el desplegable', async () => {
		const { alCambiar } = montar(1);
		const selector = page.getByRole('combobox', { name: M.recetas.cantidadTandaLeyenda });
		selector.element().focus();
		await selector.selectOptions('2');

		expect(alCambiar).toHaveBeenCalledExactlyOnceWith(2);
		expect(document.activeElement).toBe(selector.element());
	});

	it('al elegir Otra cantidad muestra el campo y el botón sin mover el foco', async () => {
		const { alCambiar } = montar(1);
		const selector = page.getByRole('combobox', { name: M.recetas.cantidadTandaLeyenda });
		selector.element().focus();
		await selector.selectOptions('otra');

		await expect.element(page.getByLabelText(M.recetas.etiquetaTandasLibres)).toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: M.recetas.botonCalcularTandas }))
			.toHaveClass('boton-secundario');
		expect(document.activeElement).toBe(selector.element());
		expect(alCambiar).not.toHaveBeenCalled();
	});

	it('con un número vacío muestra el error y enfoca el campo', async () => {
		const { alCambiar } = montar(1);
		await page
			.getByRole('combobox', { name: M.recetas.cantidadTandaLeyenda })
			.selectOptions('otra');
		const reproducirSonido = vi.spyOn(sonido, 'reproducir');
		const campo = page.getByLabelText(M.recetas.etiquetaTandasLibres);
		await page.getByRole('button', { name: M.recetas.botonCalcularTandas }).click();

		await expect.element(page.getByText(M.recetas.errorTandasLibres)).toBeInTheDocument();
		expect(campo.element()).toHaveAttribute('aria-invalid', 'true');
		expect(document.activeElement).toBe(campo.element());
		expect(reproducirSonido).toHaveBeenCalledExactlyOnceWith('error');
		expect(alCambiar).not.toHaveBeenCalled();
	});

	it('calcula una cantidad libre y la avisa', async () => {
		const { alCambiar } = montar(1);
		const reproducir = vi.spyOn(sonido, 'reproducir');
		await page
			.getByRole('combobox', { name: M.recetas.cantidadTandaLeyenda })
			.selectOptions('otra');
		await page.getByLabelText(M.recetas.etiquetaTandasLibres).fill('2.5');
		await page.getByRole('button', { name: M.recetas.botonCalcularTandas }).click();

		await esperar(() => expect(alCambiar).toHaveBeenCalledExactlyOnceWith(2.5));
		expect(reproducir).not.toHaveBeenCalledWith('error');
	});

	it('después de Calcular con 2 mantiene Otra cantidad, el texto y el foco en Calcular', async () => {
		const { alCambiar } = montar(1);
		await page
			.getByRole('combobox', { name: M.recetas.cantidadTandaLeyenda })
			.selectOptions('otra');
		await page.getByLabelText(M.recetas.etiquetaTandasLibres).fill('2');
		const calcular = page.getByRole('button', { name: M.recetas.botonCalcularTandas });
		await calcular.click();

		await esperar(() => expect(alCambiar).toHaveBeenCalledExactlyOnceWith(2));
		await expect
			.element(page.getByRole('combobox', { name: M.recetas.cantidadTandaLeyenda }))
			.toHaveValue('otra');
		await expect.element(page.getByLabelText(M.recetas.etiquetaTandasLibres)).toHaveValue('2');
		expect(document.activeElement).toBe(calcular.element());
	});

	it('abre en Otra cantidad con el número puesto cuando las tandas no son fijas', async () => {
		montar(3);
		const selector = page.getByRole('combobox', { name: M.recetas.cantidadTandaLeyenda });
		await expect.element(selector).toHaveValue('otra');
		await expect.element(page.getByLabelText(M.recetas.etiquetaTandasLibres)).toHaveValue('3');
	});

	it('no tiene violaciones de accesibilidad', async () => {
		montar(1);
		await page
			.getByRole('combobox', { name: M.recetas.cantidadTandaLeyenda })
			.selectOptions('otra');
		await expect.element(page.getByLabelText(M.recetas.etiquetaTandasLibres)).toBeInTheDocument();

		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
