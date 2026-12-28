import '../../app.css';
import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import type { ResumenDeReceta } from '$lib/datos/consultas';
import type { Moneda } from '$lib/dominio/tipos';
import { M } from '$lib/mensajes/ui';
import ResumenDeRecetaComponent from './ResumenDeReceta.svelte';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };
const resumen: ResumenDeReceta = {
	ingredientesCc: 8500000,
	gastosCc: 0,
	trabajoCc: 0,
	totalCc: 8500000,
	decoracionesCc: 0,
	porPiezaCc: 236111,
	costoPiezaConocidoCc: 236111,
	precioPiezaCentavos: 3550,
	gananciaPiezaCc: 118889,
	precioDocenaCentavos: 42600,
	faltaTrabajoEnAjustes: false,
	faltantes: []
};

const sinRegion = { rules: { region: { enabled: false } } };

function legible(elemento: Element): string[] {
	const recorrido = document.createTreeWalker(elemento, NodeFilter.SHOW_TEXT);
	const nodos: string[] = [];
	for (let nodo = recorrido.nextNode(); nodo; nodo = recorrido.nextNode()) {
		if (nodo.parentElement?.closest('[aria-hidden="true"]')) continue;
		if (nodo.textContent?.trim()) nodos.push(nodo.textContent.trim());
	}
	return nodos;
}

function renglones(): HTMLElement[] {
	return [...document.querySelectorAll('div p')] as HTMLElement[];
}

describe('ResumenDeReceta', () => {
	it('muestra el detalle del costo sin repetir el precio ni la ganancia', async () => {
		render(ResumenDeRecetaComponent, { resumen, moneda });
		expect(document.querySelectorAll('h2')).toHaveLength(0);
		expect(renglones().map((parrafo) => legible(parrafo).join(' '))).toContain(
			'Costo de la tanda: $850.00'
		);
		// Sin gastos, ingredientes y tanda valen lo mismo y el importe sale dos veces.
		expect(document.body.textContent).toContain('Ingredientes: $850.00');
		expect(document.body.textContent).toContain('Costo de la tanda: $850.00');
		await expect.element(page.getByText('$23.61', { exact: true })).toBeInTheDocument();
		await expect.element(page.getByText('$426.00', { exact: true })).toBeInTheDocument();
		expect(document.body.textContent).not.toContain(M.recetas.resumenEtiquetaPrecio);
		expect(document.body.textContent).not.toContain(M.recetas.resumenEtiquetaGanancia);
		expect(document.body.textContent).not.toContain('$35.50');
		expect(document.body.textContent).not.toContain('$11.89');
	});

	it('destaca el costo de la tanda en el color del texto, no en el de la ganancia', () => {
		render(ResumenDeRecetaComponent, { resumen, moneda });
		const cifra = document.querySelector('p.destacado .cifra') as HTMLElement;
		expect(cifra.textContent).toBe('$850.00');
		expect(getComputedStyle(cifra).color).toBe(getComputedStyle(document.body).color);
	});

	it('muestra los ingredientes y oculta los extras cuando no hay', async () => {
		render(ResumenDeRecetaComponent, { resumen, moneda });
		const textos = renglones().map((parrafo) => legible(parrafo).join(' '));
		expect(textos).toContain('Ingredientes: $850.00');
		expect(textos.some((texto) => texto.includes('Extras:'))).toBe(false);
	});

	it('muestra un solo renglón de extras con la suma de gastos y decoraciones', async () => {
		render(ResumenDeRecetaComponent, {
			resumen: {
				...resumen,
				ingredientesCc: 400000,
				gastosCc: 120000,
				decoracionesCc: 120000,
				totalCc: 640000,
				porPiezaCc: 53333,
				precioPiezaCentavos: 800,
				gananciaPiezaCc: 26667,
				precioDocenaCentavos: 9600
			},
			moneda
		});
		const lineas = renglones().map((p) => legible(p).join(' '));
		const indices = lineas.flatMap((linea, indice) =>
			linea.includes(M.recetas.resumenEtiquetaExtras) ? [indice] : []
		);
		expect(indices).toEqual([1]);
		expect(lineas[1]).toBe('Extras: $24.00');
		expect(lineas[2]).toBe('Costo de la tanda: $64.00');
	});

	it('explica cuando faltan las piezas y no muestra precio cero', async () => {
		render(ResumenDeRecetaComponent, {
			resumen: {
				...resumen,
				porPiezaCc: null,
				costoPiezaConocidoCc: null,
				precioPiezaCentavos: null,
				gananciaPiezaCc: null,
				precioDocenaCentavos: null
			},
			moneda
		});
		await expect
			.element(page.getByText(/Escribe las piezas por tanda para calcular el precio por pieza/))
			.toBeInTheDocument();
		await expect.element(page.getByText(/Precio de venta por pieza/)).not.toBeInTheDocument();
	});

	it('avisa si falta un ingrediente, oculta la docena y no tiene violaciones de accesibilidad', async () => {
		render(ResumenDeRecetaComponent, {
			resumen: { ...resumen, faltantes: ['ingrediente'], costoPiezaConocidoCc: null },
			lineas: [],
			moneda
		});
		await expect.element(page.getByText('Costo incompleto.')).toBeInTheDocument();
		expect(document.body.textContent).not.toContain(M.recetas.resumenEtiquetaDocena);
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('cada dato del resumen se lee en un solo nodo de texto', async () => {
		render(ResumenDeRecetaComponent, {
			resumen: { ...resumen, gastosCc: 500000, decoracionesCc: 900000, totalCc: 9400000 },
			moneda
		});

		const parrafos = renglones();
		expect(parrafos.length).toBeGreaterThan(0);
		for (const parrafo of parrafos) {
			expect(legible(parrafo)).toHaveLength(1);
			expect(parrafo.querySelector('[aria-hidden="true"]')).toBeTruthy();
			expect(parrafo.querySelector('.cifra')).toBeTruthy();
		}
	});

	it('no muestra precios cuando la receta esta vacia', async () => {
		render(ResumenDeRecetaComponent, {
			resumen: {
				ingredientesCc: 0,
				gastosCc: 0,
				trabajoCc: 0,
				totalCc: 0,
				decoracionesCc: 0,
				porPiezaCc: 0,
				costoPiezaConocidoCc: 0,
				precioPiezaCentavos: 0,
				gananciaPiezaCc: 0,
				precioDocenaCentavos: 0,
				faltaTrabajoEnAjustes: false,
				faltantes: []
			},
			moneda,
			vacia: true
		});

		await expect
			.element(page.getByText('Esta receta no tiene ingredientes', { exact: false }))
			.toBeInTheDocument();
		expect(document.body.textContent).not.toContain('Precio de venta por pieza');
	});

	it('muestra el trabajo después de los extras y la nota sobre la ganancia debajo de la docena', async () => {
		render(ResumenDeRecetaComponent, {
			resumen: {
				...resumen,
				gastosCc: 500000,
				trabajoCc: 1050000,
				totalCc: 10050000,
				porPiezaCc: 279167,
				precioPiezaCentavos: 4200,
				gananciaPiezaCc: 140833,
				precioDocenaCentavos: 50400
			},
			moneda
		});
		const lineas = renglones().map((p) => legible(p).join(' '));

		expect(lineas.indexOf('Extras: $50.00')).toBeLessThan(
			lineas.indexOf('Trabajo y gastos fijos: $105.00')
		);
		expect(lineas.indexOf('Trabajo y gastos fijos: $105.00')).toBeLessThan(
			lineas.indexOf('Costo de la tanda: $1,005.00')
		);
		expect(lineas.indexOf('$504.00')).toBeLessThan(
			lineas.indexOf('La ganancia es aparte de lo que paga el trabajo.')
		);
	});

	it('oculta el renglón y la nota cuando el trabajo es cero', async () => {
		render(ResumenDeRecetaComponent, { resumen, moneda });

		expect(document.body.textContent).not.toContain('Trabajo y gastos fijos:');
		expect(document.body.textContent).not.toContain('La ganancia es aparte');
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('avisa cuando la receta pide minutos y falta el valor de la hora', async () => {
		render(ResumenDeRecetaComponent, {
			resumen: { ...resumen, faltaTrabajoEnAjustes: true },
			moneda
		});

		await expect
			.element(page.getByText('Falta escribir cuánto vale una hora, en Configuración.'))
			.toBeInTheDocument();
		expect(document.body.textContent).not.toContain('Trabajo y gastos fijos:');
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('dibuja una barra de tres tramos arriba de los renglones, con el de extras más ancho', async () => {
		render(ResumenDeRecetaComponent, {
			resumen: {
				...resumen,
				ingredientesCc: 2266000,
				gastosCc: 3260000,
				trabajoCc: 975000,
				totalCc: 6501000
			},
			moneda
		});

		const barra = document.querySelector('.barra') as HTMLElement;
		expect(barra).toBeTruthy();
		expect(barra.getAttribute('aria-hidden')).toBe('true');
		expect(barra.getBoundingClientRect().top).toBeLessThan(
			renglones()[0].getBoundingClientRect().top
		);
		expect(barra.getBoundingClientRect().height).toBeCloseTo(12, 1);
		const tramos = [...barra.querySelectorAll('.tramo')] as HTMLElement[];
		expect(tramos).toHaveLength(3);
		const anchos = tramos.map((tramo) => tramo.getBoundingClientRect().width);
		expect(anchos[1]).toBeGreaterThan(anchos[0]);
		expect(anchos[1]).toBeGreaterThan(anchos[2]);
		const cuadrados = [...document.querySelectorAll('.cuadrado')] as HTMLElement[];
		expect(cuadrados).toHaveLength(3);
		for (const cuadrado of cuadrados) {
			expect(cuadrado.getAttribute('aria-hidden')).toBe('true');
			expect(cuadrado.getBoundingClientRect().width).toBeCloseTo(12, 1);
		}
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('no dibuja barra ni cuadrados con una sola parte', () => {
		render(ResumenDeRecetaComponent, { resumen, moneda });

		expect(document.querySelector('.barra')).toBeNull();
		expect(document.querySelector('.cuadrado')).toBeNull();
	});

	it('muestra ingredientes en cero con extras y sin barra', () => {
		render(ResumenDeRecetaComponent, {
			resumen: {
				...resumen,
				ingredientesCc: 0,
				gastosCc: 120000,
				totalCc: 120000
			},
			moneda
		});

		const textos = renglones().map((parrafo) => legible(parrafo).join(' '));
		expect(textos).toContain('Ingredientes: $0.00');
		expect(textos).toContain('Extras: $12.00');
		expect(document.querySelector('.barra')).toBeNull();
		expect(document.querySelector('.cuadrado')).toBeNull();
	});

	it('la barra y sus cuadrados saltan ingredientes en cero con extras y trabajo', () => {
		render(ResumenDeRecetaComponent, {
			resumen: {
				...resumen,
				ingredientesCc: 0,
				gastosCc: 3260000,
				trabajoCc: 975000,
				totalCc: 4235000
			},
			moneda
		});

		const textos = renglones().map((parrafo) => legible(parrafo).join(' '));
		expect(textos).toContain('Ingredientes: $0.00');
		const barra = document.querySelector('.barra') as HTMLElement;
		expect(barra.querySelectorAll('.tramo')).toHaveLength(2);
		const cuadrados = [...document.querySelectorAll('.cuadrado')];
		expect(cuadrados).toHaveLength(2);
		const renglonIngredientes = renglones().find((parrafo) =>
			legible(parrafo).join(' ').startsWith('Ingredientes:')
		) as HTMLElement;
		expect(renglonIngredientes.parentElement?.querySelector('.cuadrado')).toBeNull();
	});

	it('borda cada tramo en alto contraste', () => {
		document.documentElement.dataset.tema = 'contraste';
		document.documentElement.style.setProperty('--color-text-primary', '#f2f2f2');
		try {
			render(ResumenDeRecetaComponent, {
				resumen: {
					...resumen,
					gastosCc: 3260000,
					trabajoCc: 975000,
					totalCc: 12006000
				},
				moneda
			});
			const tramos = [...document.querySelectorAll('.tramo')] as HTMLElement[];
			const sonda = document.createElement('span');
			sonda.style.color = 'var(--color-text-primary)';
			document.body.appendChild(sonda);
			for (const tramo of tramos) {
				expect(getComputedStyle(tramo).borderTopWidth).toBe('1px');
				expect(getComputedStyle(tramo).borderTopColor).toBe(getComputedStyle(sonda).color);
			}
			sonda.remove();
		} finally {
			delete document.documentElement.dataset.tema;
			document.documentElement.style.removeProperty('--color-text-primary');
		}
	});
});
