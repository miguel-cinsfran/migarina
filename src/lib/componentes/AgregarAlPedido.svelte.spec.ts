import '../../app.css';
import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import type { Moneda } from '$lib/dominio/tipos';
import AgregarAlPedido from './AgregarAlPedido.svelte';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };
const recetas = [{ id: 'galletas', nombre: 'Galletas de chocolate' }];
const mercancias = [{ id: 'platos', nombre: 'Platos' }];

function base(extra: Record<string, unknown> = {}) {
	return { recetas, mercancias, moneda, alAgregar: vi.fn(), ...extra };
}

describe('AgregarAlPedido', () => {
	it('muestra los dos grupos con sus productos', async () => {
		render(AgregarAlPedido, base());
		const grupos = [...document.querySelectorAll('optgroup')].map((grupo) =>
			grupo.getAttribute('label')
		);
		expect(grupos).toEqual(['Recetas', 'Mercancías']);
		await expect
			.element(page.getByRole('option', { name: 'Galletas de chocolate' }))
			.toBeInTheDocument();
		await expect.element(page.getByRole('option', { name: 'Platos' })).toBeInTheDocument();
	});

	it('asocia la ayuda del precio con aria-describedby', async () => {
		render(AgregarAlPedido, base());
		const ayuda = document.getElementById('precio-de-pedido-ayuda');
		expect(ayuda?.textContent).toBe('Si lo dejas vacío, se usa el precio sugerido.');
		const descrito = document.getElementById('precio-de-pedido')?.getAttribute('aria-describedby');
		expect(descrito).toContain('precio-de-pedido-ayuda');
	});

	it('al elegir una receta dice el precio sugerido en la ayuda del precio', async () => {
		render(
			AgregarAlPedido,
			base({
				recetas: [{ id: 'galletas', nombre: 'Galletas de chocolate', precioSugeridoCentavos: 2350 }]
			})
		);
		await page.getByRole('combobox', { name: 'Producto' }).selectOptions('receta:galletas');
		await expect
			.element(page.getByLabelText('Precio por unidad, opcional'))
			.toHaveAccessibleDescription('Si lo dejas vacío, se usa el precio sugerido: $23.50.');
	});

	it('al elegir una mercancía sin precio sugerido pide escribir uno', async () => {
		render(
			AgregarAlPedido,
			base({ mercancias: [{ id: 'platos', nombre: 'Platos', precioSugeridoCentavos: null }] })
		);
		await page.getByRole('combobox', { name: 'Producto' }).selectOptions('mercancia:platos');
		await expect
			.element(page.getByLabelText('Precio por unidad, opcional'))
			.toHaveAccessibleDescription('Este producto no tiene precio calculado. Escribe uno.');
	});

	it('sin precio sugerido y sin precio escrito lo pide con la ayuda', async () => {
		const alAgregar = vi.fn();
		const alFallar = vi.fn();
		render(
			AgregarAlPedido,
			base({
				mercancias: [{ id: 'platos', nombre: 'Platos', precioSugeridoCentavos: null }],
				alAgregar,
				alFallar
			})
		);
		await page.getByRole('combobox', { name: 'Producto' }).selectOptions('mercancia:platos');
		await page.getByLabelText('Cantidad').fill('2');
		await page.getByRole('button', { name: 'Agregar' }).click();

		await expect.element(page.getByText('Escribe el precio')).toBeInTheDocument();
		await expect
			.element(page.getByLabelText('Precio por unidad, opcional'))
			.toHaveAccessibleDescription(
				'Este producto no tiene precio calculado. Escribe uno. Escribe el precio'
			);
		expect(document.activeElement).toBe(document.getElementById('precio-de-pedido'));
		expect(alAgregar).not.toHaveBeenCalled();
		expect(alFallar).toHaveBeenCalledTimes(1);
	});

	it('agrega con el precio escrito un producto sin precio calculado', async () => {
		const alAgregar = vi.fn().mockResolvedValue(undefined);
		render(
			AgregarAlPedido,
			base({
				mercancias: [{ id: 'platos', nombre: 'Platos', precioSugeridoCentavos: null }],
				alAgregar
			})
		);
		await page.getByRole('combobox', { name: 'Producto' }).selectOptions('mercancia:platos');
		await page.getByLabelText('Cantidad').fill('2');
		await page.getByLabelText('Precio por unidad, opcional').fill('45.50');
		await page.getByRole('button', { name: 'Agregar' }).click();

		await expect.poll(() => alAgregar.mock.calls.length).toBe(1);
		expect(alAgregar).toHaveBeenCalledWith('mercancia', 'platos', 2, 4550);
	});

	it('un segundo toque rápido con los campos vacíos no cae en ningún campo', async () => {
		render(AgregarAlPedido, base());
		const boton = page.getByRole('button', { name: 'Agregar' }).element();
		const zona = boton.getBoundingClientRect();
		const x = zona.x + zona.width / 2;
		const y = zona.y + 8;
		const bajoElDedo = () => document.elementFromPoint(x, y)?.closest('input, select, button');
		await page.getByRole('button', { name: 'Agregar' }).click();
		await expect.element(page.getByText('Escribe un número entero')).toBeInTheDocument();

		expect(bajoElDedo()).toBeNull();
		await expect.poll(bajoElDedo).not.toBeNull();
	});

	it('usa campo de texto y no deshabilita agregar', async () => {
		render(AgregarAlPedido, base());
		await expect.element(page.getByLabelText('Cantidad')).toHaveAttribute('type', 'text');
		await expect
			.element(page.getByLabelText('Precio por unidad, opcional'))
			.toHaveAttribute('type', 'text');
		await expect.element(page.getByRole('button', { name: 'Agregar' })).not.toBeDisabled();
	});

	it('con cantidad en cero pide un entero y lleva el foco', async () => {
		const alAgregar = vi.fn();
		render(AgregarAlPedido, base({ alAgregar }));
		await page.getByRole('combobox', { name: 'Producto' }).selectOptions('receta:galletas');
		await page.getByLabelText('Cantidad').fill('0');
		await page.getByRole('button', { name: 'Agregar' }).click();
		await expect
			.element(page.getByText('Escribe un número entero mayor que cero'))
			.toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('cantidad-de-pedido'));
		expect(alAgregar).not.toHaveBeenCalled();
	});

	it('con cantidad con letras pide un entero', async () => {
		const alAgregar = vi.fn();
		render(AgregarAlPedido, base({ alAgregar }));
		await page.getByRole('combobox', { name: 'Producto' }).selectOptions('receta:galletas');
		await page.getByLabelText('Cantidad').fill('tantas');
		await page.getByRole('button', { name: 'Agregar' }).click();
		await expect
			.element(page.getByText('Escribe un número entero mayor que cero'))
			.toBeInTheDocument();
		expect(alAgregar).not.toHaveBeenCalled();
	});

	it('con precio con letras pide un precio válido', async () => {
		const alAgregar = vi.fn();
		render(AgregarAlPedido, base({ alAgregar }));
		await page.getByRole('combobox', { name: 'Producto' }).selectOptions('receta:galletas');
		await page.getByLabelText('Cantidad').fill('2');
		await page.getByLabelText('Precio por unidad, opcional').fill('tanto');
		await page.getByRole('button', { name: 'Agregar' }).click();
		await expect.element(page.getByText('Escribe un precio válido')).toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('precio-de-pedido'));
		expect(alAgregar).not.toHaveBeenCalled();
	});

	it('muestra un aviso sin texto interno si falla la consulta', async () => {
		const alAgregar = vi
			.fn()
			.mockRejectedValue(new Error('La receta Galletas todavía no tiene precio calculado'));
		const alFallar = vi.fn();
		render(AgregarAlPedido, base({ alAgregar, alFallar }));
		await page.getByRole('combobox', { name: 'Producto' }).selectOptions('receta:galletas');
		await page.getByLabelText('Cantidad').fill('2');
		await page.getByRole('button', { name: 'Agregar' }).click();
		await expect.element(page.getByText('No se pudo agregar.')).toBeInTheDocument();
		expect(document.getElementById('producto-de-pedido')?.getAttribute('aria-invalid')).toBe(
			'true'
		);
		expect(document.activeElement).toBe(document.getElementById('producto-de-pedido'));
		expect(alFallar).toHaveBeenCalledTimes(1);
	});

	it('agrega con precio vacío usando el sugerido', async () => {
		const alAgregar = vi.fn().mockResolvedValue(undefined);
		render(AgregarAlPedido, base({ alAgregar }));
		await page.getByRole('combobox', { name: 'Producto' }).selectOptions('mercancia:platos');
		await page.getByLabelText('Cantidad').fill('3');
		await page.getByRole('button', { name: 'Agregar' }).click();
		await expect.poll(() => alAgregar.mock.calls.length).toBe(1);
		expect(alAgregar).toHaveBeenCalledWith('mercancia', 'platos', 3, undefined);
	});

	it('agrega con precio escrito', async () => {
		const alAgregar = vi.fn().mockResolvedValue(undefined);
		render(AgregarAlPedido, base({ alAgregar }));
		await page.getByRole('combobox', { name: 'Producto' }).selectOptions('receta:galletas');
		await page.getByLabelText('Cantidad').fill('2');
		await page.getByLabelText('Precio por unidad, opcional').fill('40');
		await page.getByRole('button', { name: 'Agregar' }).click();
		await expect.poll(() => alAgregar.mock.calls.length).toBe(1);
		expect(alAgregar).toHaveBeenCalledWith('receta', 'galletas', 2, 4000);
	});

	it('después de agregar deja el producto sin elegir y el foco en su campo', async () => {
		const alAgregar = vi.fn().mockResolvedValue(undefined);
		render(AgregarAlPedido, base({ alAgregar }));
		await page.getByRole('combobox', { name: 'Producto' }).selectOptions('receta:galletas');
		await page.getByLabelText('Cantidad').fill('2');
		await page.getByRole('button', { name: 'Agregar' }).click();

		await expect.poll(() => alAgregar.mock.calls.length).toBe(1);
		await expect
			.poll(() => (document.getElementById('producto-de-pedido') as HTMLSelectElement).value)
			.toBe('');
		expect((document.getElementById('cantidad-de-pedido') as HTMLInputElement).value).toBe('');
		expect((document.getElementById('precio-de-pedido') as HTMLInputElement).value).toBe('');
		expect(document.activeElement).toBe(document.getElementById('producto-de-pedido'));
	});

	it('sin productos avisa y no muestra el formulario', async () => {
		render(AgregarAlPedido, base({ recetas: [], mercancias: [] }));
		await expect
			.element(page.getByText('No hay recetas ni mercancías para agregar.'))
			.toBeInTheDocument();
		await expect.element(page.getByLabelText('Cantidad')).not.toBeInTheDocument();
	});

	it('mantiene el título y el botón de hoy por defecto', async () => {
		render(AgregarAlPedido, base());
		await expect
			.element(page.getByRole('heading', { level: 2, name: 'Agregar al pedido' }))
			.toBeInTheDocument();
		await expect.element(page.getByRole('button', { name: 'Agregar' })).toBeInTheDocument();
	});

	it('con titulo vacío no pone encabezado y el nombre queda solo en el formulario', async () => {
		render(AgregarAlPedido, base({ titulo: '', textoBoton: 'Anotar venta' }));
		expect(document.querySelector('h2')).toBeNull();
		await expect.element(page.getByRole('form', { name: 'Anotar venta' })).toBeInTheDocument();
		await expect.element(page.getByRole('button', { name: 'Anotar venta' })).toBeInTheDocument();
		expect(page.getByRole('region', { name: 'Anotar venta' }).query()).toBeNull();
		expect([...document.querySelectorAll('[aria-label="Anotar venta"]')]).toEqual([
			document.querySelector('form')
		]);
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('mientras guarda no dispara dos veces la acción', async () => {
		let terminar!: () => void;
		const alAgregar = vi.fn(
			() =>
				new Promise<void>((resolver) => {
					terminar = resolver;
				})
		);
		render(AgregarAlPedido, base({ alAgregar }));
		await page.getByRole('combobox', { name: 'Producto' }).selectOptions('receta:galletas');
		await page.getByLabelText('Cantidad').fill('2');
		await page.getByRole('button', { name: 'Agregar' }).click();
		expect(alAgregar).toHaveBeenCalledTimes(1);
		document
			.querySelector('form')
			?.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
		expect(alAgregar).toHaveBeenCalledTimes(1);
		terminar();
		await expect
			.poll(() => (document.querySelector('button[type="submit"]') as HTMLButtonElement).disabled)
			.toBe(false);
	});

	it('ofrece cada presentación con el nombre de la receta y su precio sugerido', async () => {
		const alAgregar = vi.fn().mockResolvedValue(undefined);
		render(
			AgregarAlPedido,
			base({
				alAgregar,
				recetas: [
					{
						id: 'galletas',
						nombre: 'Galletas de chocolate',
						precioSugeridoCentavos: 2350,
						presentaciones: [{ id: 'docena', nombre: 'Docena', piezas: 12, precioCentavos: 38000 }]
					}
				],
				mercancias: []
			})
		);
		await expect
			.element(page.getByRole('option', { name: 'Galletas de chocolate, Docena' }))
			.toBeInTheDocument();
		await page.getByRole('combobox', { name: 'Producto' }).selectOptions('receta:galletas:docena');
		await expect
			.element(page.getByLabelText('Precio por unidad, opcional'))
			.toHaveAccessibleDescription('Si lo dejas vacío, se usa el precio sugerido: $380.00.');
		await page.getByLabelText('Cantidad').fill('2');
		await page.getByLabelText('Precio por unidad, opcional').fill('380');
		await page.getByRole('button', { name: 'Agregar' }).click();

		await expect.poll(() => alAgregar.mock.calls.length).toBe(1);
		expect(alAgregar).toHaveBeenCalledWith('receta', 'galletas', 2, 38000, {
			id: 'docena',
			nombre: 'Docena',
			piezas: 12
		});
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('no tiene violaciones con productos ni vacío', async () => {
		render(AgregarAlPedido, base());
		expect((await axe.run(document.body)).violations).toEqual([]);
	});
});
