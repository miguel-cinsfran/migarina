import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import type { LineaDePedido } from '$lib/datos/db';
import type { Moneda } from '$lib/dominio/tipos';
import { sonido } from '$lib/sonido/sonido';
import LineasDePedido from './LineasDePedido.svelte';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };
const sinRegion = { rules: { region: { enabled: false } } };

const galletas = '24 Galletas de chocolate a $35.50: $852.00';
const platos = '3 Platos a $25.50: $76.50';

const lineas: LineaDePedido[] = [
	{
		id: 'linea-galletas',
		pedidoId: 'pedido',
		tipo: 'receta',
		refId: 'galletas',
		nombre: 'Galletas de chocolate',
		cantidad: 24,
		precioUnitarioCentavos: 3550,
		costoUnitarioCc: 200000,
		creadoEn: 1
	},
	{
		id: 'linea-platos',
		pedidoId: 'pedido',
		tipo: 'mercancia',
		refId: 'platos',
		nombre: 'Platos',
		cantidad: 3,
		precioUnitarioCentavos: 2550,
		costoUnitarioCc: 150000,
		creadoEn: 2
	}
];

function base(extra: Record<string, unknown> = {}) {
	return {
		lineas,
		moneda,
		alCambiar: vi.fn(),
		alQuitar: vi.fn(),
		...extra
	};
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe('LineasDePedido', () => {
	it('muestra cada fila con cantidad, precio y subtotal', async () => {
		render(LineasDePedido, base());
		const filaGalletas = page.getByRole('button', { name: galletas });
		const filaPlatos = page.getByRole('button', { name: platos });
		await expect.element(filaGalletas).toBeInTheDocument();
		await expect.element(filaPlatos).toBeInTheDocument();
		expect(filaGalletas.element().querySelector('.principal')?.textContent).toBe(
			'24 Galletas de chocolate'
		);
		expect(filaGalletas.element().querySelector('.detalle')?.textContent).toBe('a $35.50');
		expect(filaGalletas.element().querySelector('.importe')?.textContent).toBe('$852.00');
		expect(filaPlatos.element().querySelector('.principal')?.textContent).toBe('3 Platos');
		expect(filaPlatos.element().querySelector('.detalle')?.textContent).toBe('a $25.50');
		expect(filaPlatos.element().querySelector('.importe')?.textContent).toBe('$76.50');
	});

	it('con cantidad 1 muestra el mismo texto y el importe a la derecha', async () => {
		render(LineasDePedido, base({ lineas: [{ ...lineas[0], cantidad: 1 }] }));
		const fila = page.getByRole('button', {
			name: '1 Galletas de chocolate a $35.50: $35.50'
		});
		await expect.element(fila).toBeInTheDocument();
		expect(fila.element().querySelector('.principal')?.textContent).toBe('1 Galletas de chocolate');
		expect(fila.element().querySelector('.detalle')?.textContent).toBe('a $35.50');
		expect(fila.element().querySelector('.importe')?.textContent).toBe('$35.50');
	});

	it('nombra los renglones con su producto y el botón Quitar con su nombre', async () => {
		render(LineasDePedido, base());
		await expect.element(page.getByRole('button', { name: galletas })).toBeInTheDocument();
		await expect.element(page.getByRole('button', { name: platos })).toBeInTheDocument();
		await page.getByRole('button', { name: galletas }).click();
		await expect
			.element(page.getByRole('button', { name: 'Quitar Galletas de chocolate' }))
			.toBeInTheDocument();
	});

	it('abrir el renglón muestra el formulario con los valores y el foco en Cantidad', async () => {
		render(LineasDePedido, base());
		const renglon = page.getByRole('button', { name: galletas });
		await renglon.click();
		await expect.element(renglon).toHaveAttribute('aria-expanded', 'true');
		await expect.element(page.getByLabelText('Cantidad')).toHaveValue('24');
		await expect.element(page.getByLabelText('Precio por unidad')).toHaveValue('35.5');
		expect(document.activeElement).toBe(document.getElementById('cantidad-linea-galletas'));
	});

	it('con cantidad en cero pide un entero y lleva el foco', async () => {
		const alCambiar = vi.fn();
		render(LineasDePedido, base({ alCambiar }));
		await page.getByRole('button', { name: galletas }).click();
		await page.getByLabelText('Cantidad').fill('0');
		await page.getByRole('button', { name: 'Guardar' }).click();
		await expect
			.element(page.getByText('Escribe un número entero mayor que cero'))
			.toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('cantidad-linea-galletas'));
		expect(alCambiar).not.toHaveBeenCalled();
	});

	it('con cantidad con letras pide un entero', async () => {
		const alCambiar = vi.fn();
		render(LineasDePedido, base({ alCambiar }));
		await page.getByRole('button', { name: galletas }).click();
		await page.getByLabelText('Cantidad').fill('tantas');
		await page.getByRole('button', { name: 'Guardar' }).click();
		await expect
			.element(page.getByText('Escribe un número entero mayor que cero'))
			.toBeInTheDocument();
		expect(alCambiar).not.toHaveBeenCalled();
	});

	it('con precio con letras pide un precio válido y lleva el foco', async () => {
		const alCambiar = vi.fn();
		render(LineasDePedido, base({ alCambiar }));
		await page.getByRole('button', { name: galletas }).click();
		await page.getByLabelText('Precio por unidad').fill('tanto');
		await page.getByRole('button', { name: 'Guardar' }).click();
		await expect.element(page.getByText('Escribe un precio válido')).toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('precio-linea-galletas'));
		expect(alCambiar).not.toHaveBeenCalled();
	});

	it('con precio vacío pide un precio válido', async () => {
		const alCambiar = vi.fn();
		render(LineasDePedido, base({ alCambiar }));
		await page.getByRole('button', { name: galletas }).click();
		await page.getByLabelText('Precio por unidad').fill('');
		await page.getByRole('button', { name: 'Guardar' }).click();
		await expect.element(page.getByText('Escribe un precio válido')).toBeInTheDocument();
		expect(alCambiar).not.toHaveBeenCalled();
	});

	it('guarda con valores nuevos y devuelve el foco al renglón', async () => {
		const alCambiar = vi.fn().mockResolvedValue(undefined);
		render(LineasDePedido, base({ alCambiar }));
		const renglon = page.getByRole('button', { name: galletas });
		await renglon.click();
		await page.getByLabelText('Cantidad').fill('12');
		await page.getByLabelText('Precio por unidad').fill('40');
		await page.getByRole('button', { name: 'Guardar' }).click();
		await expect.poll(() => alCambiar.mock.calls.length).toBe(1);
		expect(alCambiar).toHaveBeenCalledWith('linea-galletas', 12, 4000);
		await expect.element(renglon).toHaveAttribute('aria-expanded', 'false');
		expect(document.activeElement).toBe(renglon.element());
	});

	it('pone Cancelar antes que Guardar en el DOM y Quitar aparte al final', async () => {
		render(LineasDePedido, base());
		await page.getByRole('button', { name: galletas }).click();
		const botones = [...document.querySelectorAll('form button')].map((boton) =>
			boton.textContent?.trim()
		);
		expect(botones).toEqual(['Cancelar', 'Guardar']);
		const delRenglon = [...document.querySelectorAll('li button')].map(
			(boton) => boton.getAttribute('aria-label') ?? boton.textContent?.trim()
		);
		expect(delRenglon.slice(0, 4)).toEqual([
			galletas,
			'Cancelar',
			'Guardar',
			'Quitar Galletas de chocolate'
		]);
	});

	it('con un renglón abierto el volveratras cancela y lo marca como atendido', async () => {
		render(LineasDePedido, base());
		const renglon = page.getByRole('button', { name: galletas });
		await renglon.click();
		await expect.element(page.getByLabelText('Cantidad')).toBeInTheDocument();
		const evento = new CustomEvent('volveratras', { cancelable: true });
		window.dispatchEvent(evento);
		expect(evento.defaultPrevented).toBe(true);
		await expect.element(renglon).toHaveAttribute('aria-expanded', 'false');
		expect(document.activeElement).toBe(renglon.element());
	});

	it('sin formulario abierto el volveratras no se cancela', async () => {
		render(LineasDePedido, base());
		const evento = new CustomEvent('volveratras', { cancelable: true });
		window.dispatchEvent(evento);
		expect(evento.defaultPrevented).toBe(false);
		await expect.element(page.getByRole('button', { name: galletas })).toBeInTheDocument();
	});

	it('en solo lectura muestra las filas sin botones de cambiar ni quitar', async () => {
		render(LineasDePedido, base({ soloLectura: true }));
		await expect.element(page.getByText(galletas)).toBeInTheDocument();
		expect(page.getByRole('button', { name: galletas }).elements()).toHaveLength(0);
		expect(
			page.getByRole('button', { name: 'Quitar Galletas de chocolate' }).elements()
		).toHaveLength(0);
		expect(page.getByRole('button', { name: platos }).elements()).toHaveLength(0);
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('en solo lectura alinea el total a la derecha y conserva la frase entera', async () => {
		render(LineasDePedido, base({ soloLectura: true }));
		await expect.element(page.getByText(galletas)).toBeInTheDocument();
		const fila = page.getByText(galletas).element().closest('p')!;
		const etiqueta = fila.querySelector('.etiqueta') as HTMLElement;
		const cifra = fila.querySelector('.cifra') as HTMLElement;
		expect(etiqueta.textContent).toBe('24 Galletas de chocolate a $35.50');
		expect(cifra.textContent).toBe('$852.00');
		expect(fila.querySelector('.texto-encima')?.textContent).toBe(galletas);
		expect(getComputedStyle(cifra).textAlign).toBe('right');
		expect(cifra.getBoundingClientRect().right).toBeCloseTo(fila.getBoundingClientRect().right, 1);
	});

	it('con sinTitulo no repite el h2 ni nombra la sección', async () => {
		render(LineasDePedido, base({ sinTitulo: true, soloLectura: true }));
		await expect.element(page.getByText(galletas)).toBeInTheDocument();
		expect(page.getByRole('heading', { level: 2 }).elements()).toHaveLength(0);
		expect(document.querySelector('section')?.getAttribute('aria-labelledby')).toBeNull();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('con la lista vacía avisa y no tiene violaciones', async () => {
		render(LineasDePedido, base({ lineas: [] }));
		await expect.element(page.getByText('Este pedido no tiene productos.')).toBeInTheDocument();
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('no tiene violaciones con líneas ni abierto', async () => {
		render(LineasDePedido, base());
		expect((await axe.run(document.body)).violations).toEqual([]);
		await page.getByRole('button', { name: galletas }).click();
		await expect.element(page.getByLabelText('Cantidad')).toBeInTheDocument();
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('dice la presentación en el renglón y en el botón de quitar', async () => {
		const conPresentacion: LineaDePedido = {
			...lineas[0],
			cantidad: 2,
			precioUnitarioCentavos: 38000,
			presentacion: { id: 'docena', nombre: 'Docena', piezas: 12 }
		};
		const texto = '2 Galletas de chocolate, Docena a $380.00: $760.00';
		render(LineasDePedido, base({ lineas: [conPresentacion] }));
		await expect.element(page.getByRole('button', { name: texto })).toBeInTheDocument();
		await page.getByRole('button', { name: texto }).click();
		await expect
			.element(page.getByRole('button', { name: 'Quitar Galletas de chocolate, Docena' }))
			.toBeInTheDocument();
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('al abrir un renglón suena abrir', async () => {
		render(LineasDePedido, base());
		const reproducir = vi.spyOn(sonido, 'reproducir');

		await page.getByRole('button', { name: galletas }).click();

		expect(reproducir).toHaveBeenCalledExactlyOnceWith('abrir');
	});

	it('al cancelar un cambio con el botón suena cancelar', async () => {
		render(LineasDePedido, base());
		await page.getByRole('button', { name: galletas }).click();
		const reproducir = vi.spyOn(sonido, 'reproducir');

		await page.getByRole('button', { name: 'Cancelar' }).click();

		expect(reproducir).toHaveBeenCalledExactlyOnceWith('cancelar');
	});

	it('al cancelar un cambio con el atrás suena cancelar', async () => {
		render(LineasDePedido, base());
		await page.getByRole('button', { name: galletas }).click();
		const reproducir = vi.spyOn(sonido, 'reproducir');

		window.dispatchEvent(new CustomEvent('volveratras', { cancelable: true }));

		await expect.poll(() => reproducir.mock.calls.length).toBe(1);
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('cancelar');
	});

	it('al guardar un cambio no suena abrir ni cancelar', async () => {
		render(LineasDePedido, base());
		const renglon = page.getByRole('button', { name: galletas });
		await renglon.click();
		const reproducir = vi.spyOn(sonido, 'reproducir');

		await page.getByRole('button', { name: 'Guardar' }).click();

		await expect.element(renglon).toHaveAttribute('aria-expanded', 'false');
		expect(reproducir).not.toHaveBeenCalledWith('abrir');
		expect(reproducir).not.toHaveBeenCalledWith('cancelar');
	});
});
