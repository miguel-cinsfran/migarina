import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { NombreRepetido } from '$lib/datos/consultas/comun';
import type { Presentacion } from '$lib/dominio/tipos';
import type { Moneda } from '$lib/dominio/tipos';
import FormularioDePresentacion from './FormularioDePresentacion.svelte';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };
const sinRegion = { rules: { region: { enabled: false } } };
const presentaciones: Presentacion[] = [
	{ id: 'docena', nombre: 'Docena', piezas: 12, precioCentavos: 38000 }
];

function base(extra: Record<string, unknown> = {}) {
	return {
		presentaciones,
		moneda,
		porPiezaCc: 196708,
		onAgregar: vi.fn().mockResolvedValue(undefined),
		onCambiar: vi.fn().mockResolvedValue(undefined),
		onQuitar: vi.fn().mockResolvedValue(undefined),
		alFallar: vi.fn(),
		...extra
	};
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe('FormularioDePresentacion', () => {
	it('muestra el renglón con su precio y la ganancia sacada de las centésimas', async () => {
		render(FormularioDePresentacion, base());
		const fila = page.getByRole('button', {
			name: 'Docena, 12 piezas, $380.00. Ganas $143.95, el 38 por ciento del precio.'
		});
		await expect.element(fila).toBeInTheDocument();
		const boton = fila.element();
		expect(boton.querySelector('.principal')?.textContent).toBe('Docena');
		expect(boton.querySelector('.detalle')?.textContent).toBe('12 piezas. Ganas $143.95.');
		expect(boton.querySelector('.importe')?.textContent).toBe('$380.00');
	});

	it('muestra solo el precio cuando no hay costo', async () => {
		render(FormularioDePresentacion, base({ porPiezaCc: null }));
		const fila = page.getByRole('button', { name: 'Docena, 12 piezas, $380.00.' });
		await expect.element(fila).toBeInTheDocument();
		expect(fila.element().querySelector('.detalle')?.textContent).toBe('12 piezas.');
		expect(fila.element().querySelector('.importe')?.textContent).toBe('$380.00');
		expect(document.body.textContent).not.toContain('Ganas');
	});

	it('deja la misma distancia entre etiqueta y campo en el primer campo y en CampoNumerico', () => {
		render(FormularioDePresentacion, base());
		const distancia = (etiqueta: Element, campo: Element) =>
			campo.getBoundingClientRect().top - etiqueta.getBoundingClientRect().bottom;
		const primero = distancia(
			document.querySelector('label[for="presentacion-nombre"]')!,
			document.getElementById('presentacion-nombre')!
		);
		const numerico = distancia(
			document.querySelector('label[for="presentacion-piezas"]')!,
			document.getElementById('presentacion-piezas')!
		);
		expect(Math.abs(primero - numerico)).toBeLessThan(1);
		const formulario = document.querySelector('form')!;
		expect(getComputedStyle(formulario).rowGap).toBe('16px');
	});

	it('avisa cuando no hay presentaciones y no tiene violaciones', async () => {
		render(FormularioDePresentacion, base({ presentaciones: [] }));
		await expect
			.element(page.getByText('Esta receta no tiene presentaciones.'))
			.toBeInTheDocument();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('agrega una presentación con Nombre, Piezas enteras y Precio, y devuelve el foco', async () => {
		const onAgregar = vi.fn().mockResolvedValue(undefined);
		render(FormularioDePresentacion, base({ presentaciones: [], onAgregar }));
		const piezas = page.getByLabelText('Piezas');
		await expect.element(piezas).toHaveAttribute('type', 'text');
		await expect.element(piezas).toHaveAttribute('inputmode', 'numeric');
		await expect.element(piezas).toHaveAttribute('pattern', '[0-9]*');
		await expect.element(page.getByLabelText('Precio')).toHaveAttribute('inputmode', 'decimal');
		await page.getByRole('textbox', { name: 'Nombre' }).fill('Caja');
		await piezas.fill('24');
		await page.getByLabelText('Precio').fill('720.50');
		await page.getByRole('button', { name: 'Agregar presentación' }).click();

		await expect.poll(() => onAgregar.mock.calls.length).toBe(1);
		expect(onAgregar).toHaveBeenCalledWith('Caja', 24, 72050);
		expect(document.activeElement).toBe(document.getElementById('presentacion-nombre'));
	});

	it('un error lleva el foco al primer campo inválido y no deshabilita agregar', async () => {
		const onAgregar = vi.fn();
		const alFallar = vi.fn();
		render(FormularioDePresentacion, base({ presentaciones: [], onAgregar, alFallar }));
		await page.getByRole('button', { name: 'Agregar presentación' }).click();
		await expect
			.element(page.getByText('Escribe el nombre de la presentación'))
			.toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('presentacion-nombre'));
		expect(alFallar).toHaveBeenCalledTimes(1);
		expect(onAgregar).not.toHaveBeenCalled();
		await expect
			.element(page.getByRole('button', { name: 'Agregar presentación' }))
			.not.toBeDisabled();

		await page.getByRole('textbox', { name: 'Nombre' }).fill('Caja');
		await page.getByLabelText('Piezas').fill('0');
		await page.getByLabelText('Precio').fill('720');
		await page.getByRole('button', { name: 'Agregar presentación' }).click();
		expect(document.activeElement).toBe(document.getElementById('presentacion-piezas'));

		await page.getByLabelText('Piezas').fill('24');
		await page.getByLabelText('Precio').fill('0');
		await page.getByRole('button', { name: 'Agregar presentación' }).click();
		expect(document.activeElement).toBe(document.getElementById('presentacion-precio'));
	});

	it('muestra el error de nombre repetido en el campo y lleva el foco', async () => {
		const onAgregar = vi.fn().mockRejectedValue(new NombreRepetido());
		render(FormularioDePresentacion, base({ onAgregar }));
		await page.getByRole('textbox', { name: 'Nombre' }).fill('docena');
		await page.getByRole('textbox', { name: 'Piezas' }).fill('12');
		await page.getByRole('textbox', { name: 'Precio' }).fill('380');
		await page.getByRole('button', { name: 'Agregar presentación' }).click();

		await expect
			.element(page.getByText('Ya hay una presentación con ese nombre.'))
			.toBeInTheDocument();
		await expect.element(page.getByLabelText('Nombre')).toHaveAttribute('aria-invalid', 'true');
		expect(document.activeElement).toBe(document.getElementById('presentacion-nombre'));
	});

	it('corrige un renglón y Cancelar devuelve el foco a ese renglón', async () => {
		const onCambiar = vi.fn().mockResolvedValue(undefined);
		render(FormularioDePresentacion, base({ onCambiar }));
		const renglon = page.getByRole('button', {
			name: 'Docena, 12 piezas, $380.00. Ganas $143.95, el 38 por ciento del precio.'
		});
		await renglon.click();
		await expect.element(page.getByLabelText('Nombre').first()).toHaveValue('Docena');
		expect(document.activeElement).toBe(document.getElementById('presentacion-nombre-docena'));

		await page.getByRole('button', { name: 'Cancelar' }).click();
		await expect.element(renglon).toHaveAttribute('aria-expanded', 'false');
		expect(document.activeElement).toBe(renglon.element());

		await renglon.click();
		await page.getByRole('textbox', { name: 'Precio' }).first().fill('400');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		await expect.poll(() => onCambiar.mock.calls.length).toBe(1);
		expect(onCambiar).toHaveBeenCalledWith('docena', 'Docena', 12, 40000);
	});

	it('pide confirmación antes de quitar', async () => {
		const onQuitar = vi.fn().mockResolvedValue(undefined);
		render(FormularioDePresentacion, base({ onQuitar }));
		await page
			.getByRole('button', {
				name: 'Docena, 12 piezas, $380.00. Ganas $143.95, el 38 por ciento del precio.'
			})
			.click();
		await page.getByRole('button', { name: 'Quitar la presentación Docena' }).click();
		await expect.element(page.getByText('¿Quitar la presentación Docena?')).toBeInTheDocument();
		await page.getByRole('button', { name: 'Sí, borrar' }).click();
		await expect.poll(() => onQuitar.mock.calls.length).toBe(1);
		expect(onQuitar).toHaveBeenCalledWith('docena');
	});

	it('no repite el título en un h2 ni nombra la sección', async () => {
		render(FormularioDePresentacion, base());
		expect(document.querySelector('h2')).toBeNull();
		expect(document.querySelector('section')?.getAttribute('aria-labelledby')).toBeNull();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('no tiene violaciones con presentaciones ni abierto', async () => {
		render(FormularioDePresentacion, base());
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
		await page
			.getByRole('button', {
				name: 'Docena, 12 piezas, $380.00. Ganas $143.95, el 38 por ciento del precio.'
			})
			.click();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
