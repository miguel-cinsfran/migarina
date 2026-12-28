import '../../app.css';
import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { obtenerAvisoVisible } from '$lib/a11y/avisar.svelte';
import type { NecesidadesDeCompra } from '$lib/dominio/mercado';
import type { Moneda } from '$lib/dominio/tipos';
import ListaDelMercado from './ListaDelMercado.svelte';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };

const resultado: NecesidadesDeCompra = {
	items: [
		{ ingredienteId: 'azucar', nombre: 'Azúcar', familia: 'peso', cantidad: 500, costoCc: 250000 },
		{ ingredienteId: 'harina', nombre: 'Harina', familia: 'peso', cantidad: 1250, costoCc: 375000 }
	],
	totalCc: 625000,
	faltantes: []
};

describe('ListaDelMercado', () => {
	it('muestra cada fila con su cantidad y su costo', async () => {
		render(ListaDelMercado, { resultado, moneda });

		await expect.element(page.getByRole('heading', { name: 'Qué comprar' })).toBeInTheDocument();
		const harina = page.getByRole('checkbox', {
			name: 'Harina: 1.25 kilos, unos $37.50.'
		});
		const azucar = page.getByRole('checkbox', {
			name: 'Azúcar: 500 gramos, unos $25.00.'
		});
		await expect.element(harina).toBeInTheDocument();
		await expect.element(azucar).toBeInTheDocument();
		const filaHarina = document.querySelector('label[for="comprar-ingrediente:harina"]')!;
		expect(filaHarina.querySelector('.principal')?.textContent).toBe('Harina');
		expect(filaHarina.querySelector('.detalle')?.textContent).toBe('1.25 kilos');
		expect(filaHarina.querySelector('.importe')?.textContent).toBe('$37.50');
		expect(filaHarina.querySelector('.nota')).toBeNull();
		expect(filaHarina.querySelector('.textos')?.closest('label')?.ariaHidden).toBe('true');
		const total = page.getByText('Total estimado: $62.50.').element().closest('p')!;
		expect(total.querySelector('.etiqueta')?.textContent).toBe('Total estimado');
		expect(total.querySelector('.cifra')?.textContent).toBe('$62.50');
	});

	it('usa la unidad en singular con cantidad uno', async () => {
		render(ListaDelMercado, {
			resultado: {
				items: [
					{
						ingredienteId: 'huevo',
						nombre: 'Huevo',
						familia: 'conteo',
						cantidad: 1,
						costoCc: 50000
					}
				],
				totalCc: 50000,
				faltantes: []
			},
			moneda
		});

		await expect
			.element(page.getByRole('checkbox', { name: 'Huevo: 1 unidad, unos $5.00.' }))
			.toBeInTheDocument();
	});

	it('avisa cuando alguna receta usa ingredientes que ya no existen', async () => {
		render(ListaDelMercado, { resultado: { ...resultado, faltantes: ['sal'] }, moneda });

		await expect
			.element(page.getByText('Algunas recetas usan ingredientes que ya no existen.'))
			.toBeInTheDocument();
	});

	it('no avisa de faltantes cuando no hay', async () => {
		render(ListaDelMercado, { resultado, moneda });

		expect(
			page.getByText('Algunas recetas usan ingredientes que ya no existen.')
		).not.toBeInTheDocument();
		await expect.element(page.getByText('Total estimado: $62.50.')).toBeInTheDocument();
	});

	it('pide elegir tandas cuando no hay nada que comprar', async () => {
		render(ListaDelMercado, { resultado: { items: [], totalCc: 0, faltantes: [] }, moneda });

		await expect
			.element(page.getByText('Elige al menos una receta con tandas.'))
			.toBeInTheDocument();
		await expect.element(page.getByRole('region', { name: 'Qué comprar' })).toBeInTheDocument();
		expect(page.getByText('Total estimado: $0.00.')).not.toBeInTheDocument();
		const dibujo = document.querySelector('svg.gata');
		expect(dibujo?.getAttribute('aria-hidden')).toBe('true');
	});

	it('nombra debajo del total las mercancías de los pedidos', async () => {
		render(ListaDelMercado, {
			resultado,
			mercancias: [
				{ refId: 'tuppers', nombre: 'Tuppers', cantidad: 3 },
				{ refId: 'bolsas', nombre: 'Bolsas', cantidad: 2 }
			],
			moneda
		});

		const textos = [...document.querySelectorAll('p, label')].map(
			(nodo) => nodo.querySelector('.texto-encima')?.textContent ?? nodo.textContent
		);
		expect(textos.indexOf('Total estimado: $62.50.')).toBeLessThan(
			textos.indexOf('De los pedidos, además: 3 Tuppers.')
		);
		await expect.element(page.getByText('De los pedidos, además: 2 Bolsas.')).toBeInTheDocument();
	});

	it('muestra solo las mercancías y ningún total cuando no hay ingredientes', async () => {
		render(ListaDelMercado, {
			resultado: { items: [], totalCc: 0, faltantes: [] },
			mercancias: [{ refId: 'tuppers', nombre: 'Tuppers', cantidad: 3 }],
			moneda
		});

		await expect.element(page.getByText('De los pedidos, además: 3 Tuppers.')).toBeInTheDocument();
		expect(page.getByText('Total estimado: $0.00.')).not.toBeInTheDocument();
		expect(page.getByText('Elige al menos una receta con tandas.')).not.toBeInTheDocument();
	});

	it('muestra dos renglones para dos mercancías distintas con el mismo nombre', async () => {
		render(ListaDelMercado, {
			resultado: { items: [], totalCc: 0, faltantes: [] },
			mercancias: [
				{ refId: 'taza-1', nombre: 'Taza', cantidad: 2 },
				{ refId: 'taza-2', nombre: 'Taza', cantidad: 3 }
			],
			moneda
		});

		await expect.element(page.getByText('De los pedidos, además: 2 Taza.')).toBeInTheDocument();
		await expect.element(page.getByText('De los pedidos, además: 3 Taza.')).toBeInTheDocument();
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(ListaDelMercado, {
			resultado,
			mercancias: [{ refId: 'tuppers', nombre: 'Tuppers', cantidad: 3 }],
			moneda
		});

		const violaciones = await axe.run(document.body);
		expect(violaciones.violations).toEqual([]);
	});

	it('pone una casilla por ingrediente y mercancía, con etiqueta hermana y 44 píxeles', async () => {
		render(ListaDelMercado, {
			resultado,
			mercancias: [{ refId: 'tuppers', nombre: 'Tuppers', cantidad: 3 }],
			marcados: { 'ingrediente:azucar': 500 },
			moneda
		});

		const casillas = [...document.querySelectorAll('input[type="checkbox"]')];
		expect(casillas.length).toBe(3);
		for (const casilla of casillas) {
			const etiqueta = casilla.nextElementSibling as HTMLLabelElement;
			expect(etiqueta.tagName).toBe('LABEL');
			expect(etiqueta.getAttribute('for')).toBe(casilla.id);
			expect(casilla.getAttribute('aria-labelledby')).toBeNull();
			const rect = casilla.getBoundingClientRect();
			expect(rect.width).toBeGreaterThanOrEqual(44);
			expect(rect.height).toBeGreaterThanOrEqual(44);
		}
		await expect
			.element(page.getByRole('checkbox', { name: 'Azúcar: 500 gramos, unos $25.00.' }))
			.toBeChecked();
		await expect.element(page.getByText('Faltan 2 de 3.')).toBeInTheDocument();
	});

	it('marcar no mueve el foco, no reordena ni avisa, y se ve distinto sin color', async () => {
		const alMarcar = vi.fn();
		render(ListaDelMercado, { resultado, alMarcar, moneda });

		const casilla = page.getByRole('checkbox', { name: 'Harina: 1.25 kilos, unos $37.50.' });
		await casilla.click();

		expect(alMarcar).toHaveBeenCalledWith('ingrediente:harina', true, 1250);
		expect(document.activeElement?.id).toBe(casilla.element().id);
		expect(obtenerAvisoVisible()).toBeNull();
		const etiquetas = [...document.querySelectorAll('input[id^="comprar-ingrediente"]')].map(
			(nodo) => nodo.getAttribute('aria-label')
		);
		expect(etiquetas).toEqual([
			'Azúcar: 500 gramos, unos $25.00.',
			'Harina: 1.25 kilos, unos $37.50.'
		]);
		const marca = getComputedStyle(casilla.element(), '::after');
		expect(marca.content).toBe('""');
		const etiqueta = casilla.element().nextElementSibling as HTMLElement;
		expect(getComputedStyle(etiqueta).textDecorationLine).toContain('line-through');
		for (const clase of ['.principal', '.detalle', '.importe']) {
			expect(
				getComputedStyle(etiqueta.querySelector(clase) as HTMLElement).textDecorationLine
			).toContain('line-through');
		}
	});

	it('tocar el importe marca la casilla', () => {
		const alMarcar = vi.fn();
		render(ListaDelMercado, { resultado, alMarcar, moneda });
		const importe = document.querySelector(
			'label[for="comprar-ingrediente:azucar"] .importe'
		) as HTMLElement;
		const rect = importe.getBoundingClientRect();
		const tocado = document.elementFromPoint(
			rect.left + rect.width / 2,
			rect.top + rect.height / 2
		) as HTMLElement;
		expect(tocado.closest('label')?.getAttribute('for')).toBe('comprar-ingrediente:azucar');
		tocado.click();
		const casilla = document.getElementById('comprar-ingrediente:azucar') as HTMLInputElement;
		expect(casilla.checked).toBe(true);
		expect(alMarcar).toHaveBeenCalledWith('ingrediente:azucar', true, 500);
	});

	it('dice que ya está todo cuando todos los renglones están marcados', async () => {
		render(ListaDelMercado, {
			resultado,
			marcados: { 'ingrediente:azucar': 500, 'ingrediente:harina': 1250 },
			moneda
		});

		await expect.element(page.getByText('Ya está todo.')).toBeInTheDocument();
	});

	it('muestra los que alcanzan con lo que hay fuera de las casillas, con e antes de i', async () => {
		render(ListaDelMercado, {
			resultado: { ...resultado, items: [resultado.items[0]], totalCc: 250000 },
			alcanzan: ['Harina', 'Higos'],
			moneda
		});

		await expect
			.element(page.getByText('Alcanza con lo que hay: Harina e Higos.'))
			.toBeInTheDocument();
		expect(page.getByRole('checkbox', { name: /Harina/ }).elements()).toEqual([]);
	});
});
