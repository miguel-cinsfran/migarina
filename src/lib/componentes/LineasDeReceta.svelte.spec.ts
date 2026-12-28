import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import type { LineaConIngrediente } from '$lib/datos/consultas';
import { sonido } from '$lib/sonido/sonido';
import LineasDeReceta from './LineasDeReceta.svelte';

const lineas: LineaConIngrediente[] = [
	{
		id: 'linea-harina',
		ingredienteId: 'harina',
		nombre: 'Harina',
		cantidad: 600,
		unidad: 'g',
		familia: 'peso'
	},
	{
		id: 'linea-huevos',
		ingredienteId: 'huevos',
		nombre: 'Huevos',
		cantidad: 3,
		unidad: 'u',
		familia: 'conteo'
	}
];

function base(extra: Record<string, unknown> = {}) {
	return {
		lineas,
		uso: 'ambas' as const,
		onQuitar: vi.fn(),
		onEnfocarAgregar: vi.fn(),
		onCambiar: vi.fn(),
		alFallar: vi.fn(),
		...extra
	};
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe('LineasDeReceta', () => {
	it('dice 1 kg en singular sin conversión', async () => {
		render(LineasDeReceta, {
			lineas: [
				{
					id: 'linea-harina',
					ingredienteId: 'harina',
					nombre: 'Harina',
					cantidad: 1,
					unidad: 'kg',
					familia: 'peso'
				}
			],
			onQuitar: vi.fn(),
			onEnfocarAgregar: vi.fn()
		});
		await expect.element(page.getByRole('button', { name: 'Harina, 1 kilo' })).toBeInTheDocument();
	});

	it('dice 0.5 l con punto decimal', async () => {
		render(LineasDeReceta, {
			lineas: [
				{
					id: 'linea-leche',
					ingredienteId: 'leche',
					nombre: 'Leche',
					cantidad: 0.5,
					unidad: 'l',
					familia: 'volumen'
				}
			],
			onQuitar: vi.fn(),
			onEnfocarAgregar: vi.fn()
		});
		await expect.element(page.getByLabelText('Leche, 0.5 litros')).toBeInTheDocument();
	});

	it('convierte 1000 g a kilos', async () => {
		render(LineasDeReceta, {
			lineas: [
				{
					id: 'linea-harina',
					ingredienteId: 'harina',
					nombre: 'Harina',
					cantidad: 1000,
					unidad: 'g',
					familia: 'peso'
				}
			],
			onQuitar: vi.fn(),
			onEnfocarAgregar: vi.fn()
		});
		await expect.element(page.getByRole('button', { name: 'Harina, 1 kilo' })).toBeInTheDocument();
	});

	it('conserva 600 gramos y 3 unidades', async () => {
		render(LineasDeReceta, { lineas, onQuitar: vi.fn(), onEnfocarAgregar: vi.fn() });
		await expect.element(page.getByLabelText('Harina, 600 gramos')).toBeInTheDocument();
		await expect.element(page.getByLabelText('Huevos, 3 unidades')).toBeInTheDocument();
	});

	it('nombra cada botón de quitar con su ingrediente al abrir el renglón', async () => {
		render(LineasDeReceta, { lineas, onQuitar: vi.fn(), onEnfocarAgregar: vi.fn() });
		await page.getByRole('button', { name: 'Harina, 600 gramos' }).click();
		await expect
			.element(page.getByRole('button', { name: 'Quitar Harina de la receta' }))
			.toBeInTheDocument();
		await page.getByRole('button', { name: 'Huevos, 3 unidades' }).click();
		await expect
			.element(page.getByRole('button', { name: 'Quitar Huevos de la receta' }))
			.toBeInTheDocument();
	});

	it('el boton Quitar lleva icono oculto sin cambiar su nombre', async () => {
		render(LineasDeReceta, { lineas, onQuitar: vi.fn(), onEnfocarAgregar: vi.fn() });
		await page.getByRole('button', { name: 'Harina, 600 gramos' }).click();
		const boton = page.getByRole('button', { name: 'Quitar Harina de la receta' });
		await expect.element(boton).toBeInTheDocument();
		const icono = document.querySelector(
			'button[aria-label="Quitar Harina de la receta"] svg'
		) as SVGSVGElement | null;
		expect(icono?.getAttribute('aria-hidden')).toBe('true');
	});

	it('muestra una línea huérfana sin ocultarla', async () => {
		render(LineasDeReceta, {
			lineas: [{ ...lineas[0], nombre: '' }],
			onQuitar: vi.fn(),
			onEnfocarAgregar: vi.fn()
		});
		expect(page.getByLabelText('Ingrediente faltante, 600 gramos').elements()).toHaveLength(1);
	});

	it('no tiene botones deshabilitados ni violaciones de accesibilidad', async () => {
		render(LineasDeReceta, { lineas, onQuitar: vi.fn(), onEnfocarAgregar: vi.fn() });
		for (const boton of await page.getByRole('button').all())
			await expect.element(boton).not.toBeDisabled();
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('cada renglón lleva su texto y la faltante abierta solo ofrece Quitar y Cancelar', async () => {
		const vista = render(LineasDeReceta, base());
		await expect
			.element(page.getByRole('button', { name: 'Harina, 600 gramos' }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: 'Huevos, 3 unidades' }))
			.toBeInTheDocument();
		await vista.unmount();

		render(LineasDeReceta, base({ lineas: [{ ...lineas[0], nombre: '' }] }));
		await page.getByRole('button', { name: 'Ingrediente faltante, 600 gramos' }).click();
		await expect
			.element(page.getByRole('button', { name: 'Quitar ingrediente faltante de la receta' }))
			.toBeInTheDocument();
		await expect.element(page.getByRole('button', { name: 'Cancelar' })).toBeInTheDocument();
		expect(page.getByRole('button', { name: 'Guardar cambios' }).elements()).toHaveLength(0);
		expect(page.getByLabelText('Cantidad').elements()).toHaveLength(0);
	});

	it('abrir el renglón muestra cantidad y unidad de la familia con el foco en Cantidad', async () => {
		render(LineasDeReceta, base());
		const renglon = page.getByRole('button', { name: 'Harina, 600 gramos' });
		await renglon.click();

		await expect.element(renglon).toHaveAttribute('aria-expanded', 'true');
		await expect.element(page.getByLabelText('Cantidad')).toHaveValue('600');
		expect(
			[...document.querySelector('#unidad-linea-harina')!.querySelectorAll('option')].map(
				(opcion) => opcion.textContent
			)
		).toEqual(['gramos', 'kilos', 'tazas', 'cucharadas', 'cucharaditas']);
		expect(document.activeElement).toBe(document.getElementById('cantidad-linea-harina'));
		expect(
			[...document.querySelectorAll('form button')].map((boton) => boton.textContent?.trim())
		).toEqual(['Cancelar', 'Guardar cambios']);
	});

	it('guarda cantidad y unidad nuevas y devuelve el foco al renglón', async () => {
		const onCambiar = vi.fn().mockResolvedValue(undefined);
		render(LineasDeReceta, base({ onCambiar }));
		const renglon = page.getByRole('button', { name: 'Harina, 600 gramos' });
		await renglon.click();
		await page.getByLabelText('Cantidad').fill('0.65');
		await page.getByRole('combobox', { name: 'Unidad' }).selectOptions('kg');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();

		await expect.poll(() => onCambiar.mock.calls.length).toBe(1);
		expect(onCambiar).toHaveBeenCalledWith('linea-harina', 0.65, 'kg');
		await expect.element(renglon).toHaveAttribute('aria-expanded', 'false');
		expect(document.activeElement).toBe(renglon.element());
	});

	it('Cancelar cierra sin guardar y devuelve el foco al renglón', async () => {
		const onCambiar = vi.fn();
		render(LineasDeReceta, base({ onCambiar }));
		const renglon = page.getByRole('button', { name: 'Harina, 600 gramos' });
		await renglon.click();
		await page.getByLabelText('Cantidad').fill('999');
		await page.getByRole('button', { name: 'Cancelar' }).click();

		await expect.element(renglon).toHaveAttribute('aria-expanded', 'false');
		expect(onCambiar).not.toHaveBeenCalled();
		expect(document.activeElement).toBe(renglon.element());
	});

	it('con un renglón abierto el volveratras cancela y sin formulario no se atiende', async () => {
		render(LineasDeReceta, base());
		const renglon = page.getByRole('button', { name: 'Harina, 600 gramos' });
		await renglon.click();
		const evento = new CustomEvent('volveratras', { cancelable: true });
		window.dispatchEvent(evento);
		expect(evento.defaultPrevented).toBe(true);
		await expect.element(renglon).toHaveAttribute('aria-expanded', 'false');
		expect(document.activeElement).toBe(renglon.element());

		const cerrado = new CustomEvent('volveratras', { cancelable: true });
		window.dispatchEvent(cerrado);
		expect(cerrado.defaultPrevented).toBe(false);
	});

	it('con cantidad inválida marca el campo, avisa y lleva el foco sin deshabilitar Guardar', async () => {
		const onCambiar = vi.fn();
		const alFallar = vi.fn();
		render(LineasDeReceta, base({ onCambiar, alFallar }));
		await page.getByRole('button', { name: 'Harina, 600 gramos' }).click();
		const guardar = page.getByRole('button', { name: 'Guardar cambios' });
		await expect.element(guardar).not.toBeDisabled();

		await page.getByLabelText('Cantidad').fill('0');
		await guardar.click();
		await expect.element(page.getByText('Escribe una cantidad mayor que cero')).toBeInTheDocument();
		const campo = document.getElementById('cantidad-linea-harina')!;
		expect(campo.getAttribute('aria-invalid')).toBe('true');
		expect(campo.getAttribute('aria-describedby')).toBe('cantidad-linea-harina-error');
		expect(document.activeElement).toBe(campo);

		await page.getByLabelText('Cantidad').fill('tantas');
		await guardar.click();
		expect(document.activeElement).toBe(campo);
		expect(onCambiar).not.toHaveBeenCalled();
		expect(alFallar).toHaveBeenCalledTimes(2);
	});

	it('solo abre un formulario a la vez y no tiene violaciones de axe', async () => {
		render(LineasDeReceta, base());
		await page.getByRole('button', { name: 'Harina, 600 gramos' }).click();
		await page.getByRole('button', { name: 'Huevos, 3 unidades' }).click();

		expect(document.querySelectorAll('form')).toHaveLength(1);
		await expect.element(page.getByLabelText('Cantidad')).toHaveValue('3');
		expect(
			[...document.querySelector('#unidad-linea-huevos')!.querySelectorAll('option')].map(
				(opcion) => opcion.textContent
			)
		).toEqual(['unidades', 'docenas']);
		expect(document.activeElement).toBe(document.getElementById('cantidad-linea-huevos'));
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('al quitar la primera línea el foco pasa al renglón sin nombre', async () => {
		const conFaltante: LineaConIngrediente[] = [
			lineas[0],
			{
				id: 'linea-huerfana',
				ingredienteId: 'desaparecido',
				nombre: '',
				cantidad: 200,
				unidad: 'g',
				familia: 'peso'
			}
		];
		const onQuitar = vi.fn(async () => {
			await vista.rerender(base({ lineas: conFaltante.slice(1), onQuitar }));
		});
		const props = base({ lineas: conFaltante, onQuitar });
		const vista = render(LineasDeReceta, props);

		await page.getByRole('button', { name: 'Harina, 600 gramos' }).click();
		await page.getByRole('button', { name: 'Quitar Harina de la receta' }).click();

		const renglonHuerfana = page.getByRole('button', {
			name: 'Ingrediente faltante, 200 gramos'
		});
		await expect.element(renglonHuerfana).toBeInTheDocument();
		expect(onQuitar).toHaveBeenCalledWith('linea-harina');
		expect(document.activeElement).toBe(renglonHuerfana.element());
	});

	it('al abrir un renglón suena abrir', async () => {
		render(LineasDeReceta, base());
		const reproducir = vi.spyOn(sonido, 'reproducir');

		await page.getByRole('button', { name: 'Harina, 600 gramos' }).click();

		expect(reproducir).toHaveBeenCalledExactlyOnceWith('abrir');
	});

	it('al cancelar un cambio con el botón suena cancelar', async () => {
		render(LineasDeReceta, base());
		await page.getByRole('button', { name: 'Harina, 600 gramos' }).click();
		const reproducir = vi.spyOn(sonido, 'reproducir');

		await page.getByRole('button', { name: 'Cancelar' }).click();

		expect(reproducir).toHaveBeenCalledExactlyOnceWith('cancelar');
	});

	it('al cancelar un cambio con el atrás suena cancelar', async () => {
		render(LineasDeReceta, base());
		await page.getByRole('button', { name: 'Harina, 600 gramos' }).click();
		const reproducir = vi.spyOn(sonido, 'reproducir');

		window.dispatchEvent(new CustomEvent('volveratras', { cancelable: true }));

		await expect.poll(() => reproducir.mock.calls.length).toBe(1);
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('cancelar');
	});

	it('al guardar un cambio no suena abrir ni cancelar', async () => {
		render(LineasDeReceta, base());
		await page.getByRole('button', { name: 'Harina, 600 gramos' }).click();
		const reproducir = vi.spyOn(sonido, 'reproducir');

		await page.getByRole('button', { name: 'Guardar cambios' }).click();

		await expect
			.element(page.getByRole('button', { name: 'Harina, 600 gramos' }))
			.toHaveAttribute('aria-expanded', 'false');
		expect(reproducir).not.toHaveBeenCalledWith('abrir');
		expect(reproducir).not.toHaveBeenCalledWith('cancelar');
	});

	it('abre con unidades de cocina y pide el peso de la taza debajo de Unidad sin mover el foco', async () => {
		render(LineasDeReceta, base());
		await page.getByRole('button', { name: 'Harina, 600 gramos' }).click();
		await page.getByRole('combobox', { name: 'Unidad' }).selectOptions('taza');

		await expect
			.element(page.getByLabelText('Cuánto pesa una taza de Harina, en gramos'))
			.toHaveValue('120');
		expect(document.activeElement).toBe(document.getElementById('cantidad-linea-harina'));
		expect(
			[...document.querySelector('#unidad-linea-harina')!.querySelectorAll('option')].map(
				(opcion) => opcion.textContent
			)
		).toEqual(['gramos', 'kilos', 'tazas', 'cucharadas', 'cucharaditas']);
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('guarda el peso de la taza nuevo con la línea y lleva el foco al primer error', async () => {
		const onCambiar = vi.fn().mockResolvedValue(undefined);
		const alFallar = vi.fn();
		render(LineasDeReceta, base({ onCambiar, alFallar }));
		await page.getByRole('button', { name: 'Harina, 600 gramos' }).click();
		await page.getByRole('combobox', { name: 'Unidad' }).selectOptions('taza');
		const peso = page.getByLabelText('Cuánto pesa una taza de Harina, en gramos');

		await peso.fill('');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		await expect.element(page.getByText('Escribe una cantidad mayor que cero')).toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('peso-de-taza-linea-harina'));
		expect(alFallar).toHaveBeenCalledTimes(1);
		expect(onCambiar).not.toHaveBeenCalled();

		await peso.fill('130');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		await expect.poll(() => onCambiar.mock.calls.length).toBe(1);
		expect(onCambiar).toHaveBeenCalledWith('linea-harina', 600, 'taza', 130);
	});

	it('con uso gramos una línea guardada en tazas conserva la opción y no pide el peso', async () => {
		render(
			LineasDeReceta,
			base({
				uso: 'gramos',
				lineas: [
					{
						id: 'linea-harina',
						ingredienteId: 'harina',
						nombre: 'Harina',
						cantidad: 2.5,
						unidad: 'taza',
						familia: 'peso',
						gramosPorTaza: 120
					}
				]
			})
		);
		await page.getByRole('button', { name: 'Harina, 2 tazas y media' }).click();
		expect(
			[...document.querySelector('#unidad-linea-harina')!.querySelectorAll('option')].map(
				(opcion) => opcion.textContent
			)
		).toEqual(['gramos', 'kilos', 'tazas']);
		await expect.element(page.getByLabelText('Unidad')).toHaveValue('taza');
		expect(
			page.getByLabelText('Cuánto pesa una taza de Harina, en gramos').elements()
		).toHaveLength(0);
	});

	it('con uso tazas conserva gramos al elegir taza y permite volver y guardar', async () => {
		const onCambiar = vi.fn().mockResolvedValue(undefined);
		render(
			LineasDeReceta,
			base({
				uso: 'tazas',
				onCambiar,
				lineas: [
					{
						id: 'linea-harina',
						ingredienteId: 'harina',
						nombre: 'Harina',
						cantidad: 300,
						unidad: 'g',
						familia: 'peso',
						gramosPorTaza: 120
					}
				]
			})
		);
		await page.getByRole('button', { name: 'Harina, 300 gramos' }).click();
		const opciones = () =>
			[...document.querySelector('#unidad-linea-harina')!.querySelectorAll('option')].map(
				(opcion) => opcion.textContent
			);
		expect(opciones()).toEqual(['tazas', 'cucharadas', 'cucharaditas', 'gramos']);

		await page.getByRole('combobox', { name: 'Unidad' }).selectOptions('taza');
		expect(opciones()).toEqual(['tazas', 'cucharadas', 'cucharaditas', 'gramos']);

		await page.getByRole('combobox', { name: 'Unidad' }).selectOptions('g');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		await expect.poll(() => onCambiar.mock.calls.length).toBe(1);
		expect(onCambiar).toHaveBeenCalledWith('linea-harina', 300, 'g');
	});
});
