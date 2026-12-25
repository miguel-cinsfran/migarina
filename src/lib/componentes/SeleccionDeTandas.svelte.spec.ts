import '../../app.css';
import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import SeleccionDeTandas from './SeleccionDeTandas.svelte';

const recetas = [
	{ id: 'pan', nombre: 'Pan', piezas: 10 },
	{ id: 'galletas', nombre: 'Galletas', piezas: 20 }
];

describe('SeleccionDeTandas', () => {
	it('pone etiqueta y descripción asociadas a cada campo', async () => {
		const valores = $state({});
		render(SeleccionDeTandas, { recetas, valores, onCalcular: vi.fn() });

		const pan = page.getByLabelText('Tandas de Pan');
		await expect.element(pan).toBeInTheDocument();
		expect(pan.element().getAttribute('aria-describedby')).toContain('tandas-pan-descripcion');
		await expect.element(page.getByText('10 piezas por tanda.')).toBeInTheDocument();
		const galletas = page.getByLabelText('Tandas de Galletas');
		await expect.element(galletas).toBeInTheDocument();
		expect(galletas.element().getAttribute('aria-describedby')).toContain(
			'tandas-galletas-descripcion'
		);
		await expect.element(page.getByText('20 piezas por tanda.')).toBeInTheDocument();
		expect(document.querySelector('form')).toHaveAttribute('novalidate');
	});

	it('deja la descripción fuera del recorrido y la conserva como descripción del campo', async () => {
		const valores = $state({});
		render(SeleccionDeTandas, { recetas, valores, onCalcular: vi.fn() });

		const pan = page.getByLabelText('Tandas de Pan');
		await expect.element(pan).toHaveAccessibleDescription('10 piezas por tanda.');
		const descripcion = document.getElementById('tandas-pan-descripcion');
		expect(descripcion?.getAttribute('aria-hidden')).toBe('true');
		expect(pan.element().getAttribute('aria-describedby')).toContain('tandas-pan-descripcion');
	});

	it('toma el vacío como cero tandas', async () => {
		const calcular = vi.fn();
		const valores = $state({});
		render(SeleccionDeTandas, { recetas, valores, onCalcular: calcular });

		await page.getByRole('button', { name: 'Calcular lista' }).click();
		await expect.poll(() => calcular.mock.calls.length).toBe(1);
		expect(calcular).toHaveBeenCalledWith([]);
	});

	it('calcula las tandas escritas', async () => {
		const calcular = vi.fn();
		const valores = $state({});
		render(SeleccionDeTandas, { recetas, valores, onCalcular: calcular });

		await page.getByLabelText('Tandas de Pan').fill('3');
		await page.getByRole('button', { name: 'Calcular lista' }).click();
		await expect.poll(() => calcular.mock.calls.length).toBe(1);
		expect(calcular).toHaveBeenCalledWith([{ recetaId: 'pan', tandas: 3 }]);
	});

	it('entiende la coma decimal', async () => {
		const calcular = vi.fn();
		const valores = $state({});
		render(SeleccionDeTandas, { recetas, valores, onCalcular: calcular });

		await page.getByLabelText('Tandas de Pan').fill('2,5');
		await page.getByRole('button', { name: 'Calcular lista' }).click();
		await expect.poll(() => calcular.mock.calls.length).toBe(1);
		expect(calcular).toHaveBeenCalledWith([{ recetaId: 'pan', tandas: 2.5 }]);
	});

	it('marca el valor inválido, avisa y devuelve el foco', async () => {
		const calcular = vi.fn();
		const fallar = vi.fn();
		const valores = $state({});
		render(SeleccionDeTandas, { recetas, valores, onCalcular: calcular, alFallar: fallar });

		await page.getByLabelText('Tandas de Galletas').fill('muchas');
		await page.getByRole('button', { name: 'Calcular lista' }).click();
		await expect.element(page.getByText('Escribe un número de tandas válido')).toBeInTheDocument();
		await expect
			.element(page.getByLabelText('Tandas de Galletas'))
			.toHaveAttribute('aria-invalid', 'true');
		expect(document.activeElement).toBe(page.getByLabelText('Tandas de Galletas').element());
		expect(calcular).not.toHaveBeenCalled();
		expect(fallar).toHaveBeenCalledTimes(1);
	});

	it('dice que no hay recetas cuando la lista está vacía', async () => {
		const valores = $state({});
		render(SeleccionDeTandas, { recetas: [], valores, onCalcular: vi.fn() });

		await expect
			.element(page.getByText('No hay recetas. Agrega una en la sección Recetas.'))
			.toBeInTheDocument();
		expect(document.querySelector('form')).toBeNull();
	});

	it('a 400 px el campo queda a la derecha de su etiqueta', () => {
		const valores = $state({});
		const vista = render(SeleccionDeTandas, {
			recetas,
			valores,
			onCalcular: vi.fn()
		});
		vista.container.style.width = '400px';

		const etiqueta = document.querySelector('label') as HTMLElement;
		const campo = document.querySelector('input') as HTMLElement;
		expect(campo.getBoundingClientRect().left).toBeGreaterThan(
			etiqueta.getBoundingClientRect().right
		);
		expect(campo.getBoundingClientRect().top).toBeLessThan(etiqueta.getBoundingClientRect().bottom);
		expect(campo.getBoundingClientRect().width).toBeCloseTo(88, 0);
		expect(campo.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
	});

	it('a 320 px con un nombre de 60 letras nada se sale del ancho', () => {
		const nombre = 'Galletas de mantequilla con chispas de chocolate y almendras tostadas';
		expect(nombre.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/gu, '')).toHaveLength(60);
		const valores = $state({});
		const vista = render(SeleccionDeTandas, {
			recetas: [{ id: 'larga', nombre, piezas: 20 }],
			valores,
			onCalcular: vi.fn()
		});
		vista.container.style.width = '320px';

		const etiqueta = document.querySelector('label') as HTMLElement;
		const campo = document.querySelector('input') as HTMLElement;
		expect(vista.container.scrollWidth).toBeLessThanOrEqual(320);
		expect(etiqueta.getBoundingClientRect().right).toBeLessThanOrEqual(320);
		expect(campo.getBoundingClientRect().right).toBeLessThanOrEqual(320);
	});

	it('el error de tandas sigue asociado al campo y se ve debajo a lo ancho', async () => {
		const valores = $state({});
		const vista = render(SeleccionDeTandas, {
			recetas,
			valores,
			onCalcular: vi.fn()
		});
		vista.container.style.width = '400px';

		await page.getByLabelText('Tandas de Galletas').fill('muchas');
		await page.getByRole('button', { name: 'Calcular lista' }).click();
		await expect.element(page.getByText('Escribe un número de tandas válido')).toBeInTheDocument();

		const fila = document.querySelectorAll('.tanda')[1] as HTMLElement;
		const campo = fila.querySelector('input') as HTMLElement;
		const error = fila.querySelector('.error') as HTMLElement;
		expect(campo.getAttribute('aria-invalid')).toBe('true');
		expect(campo.getAttribute('aria-describedby')).toContain('tandas-galletas-error');
		expect(error.getBoundingClientRect().top).toBeGreaterThanOrEqual(
			campo.getBoundingClientRect().bottom - 1
		);
		expect(error.getBoundingClientRect().width).toBeCloseTo(fila.getBoundingClientRect().width, 0);
	});

	it('no tiene violaciones de accesibilidad', async () => {
		const valores = $state({});
		render(SeleccionDeTandas, { recetas, valores, onCalcular: vi.fn() });

		const resultado = await axe.run(document.body);
		expect(resultado.violations).toEqual([]);
	});
});
