import '../../app.css';
import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import type { ResumenDeVentasConRango } from '$lib/datos/consultas';
import type { Moneda } from '$lib/dominio/tipos';
import { M } from '$lib/mensajes/ui';
import { sonido } from '$lib/sonido/sonido';
import ResumenDeVentas from './ResumenDeVentas.svelte';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };

function rango(
	pedidos: number,
	cobradoCentavos: number,
	gananciaCc: number,
	sinCosto = 0
): ResumenDeVentasConRango {
	return { desde: 1, hasta: 2, pedidos, cobradoCentavos, costoCc: 0, gananciaCc, sinCosto };
}

const vacia = rango(0, 0, 0);

function comprobarBloque(bloque: HTMLElement, frase: HTMLElement) {
	const rectBloque = bloque.getBoundingClientRect();
	const rectFrase = frase.getBoundingClientRect();
	for (const propiedad of ['left', 'top', 'width', 'height'] as const) {
		expect(rectFrase[propiedad]).toBeCloseTo(rectBloque[propiedad], 1);
	}
	const margen = 6;
	const puntos: [number, number][] = [
		[rectBloque.left + rectBloque.width / 2, rectBloque.top + rectBloque.height / 2],
		[rectBloque.left + margen, rectBloque.top + margen],
		[rectBloque.right - margen, rectBloque.top + margen],
		[rectBloque.left + margen, rectBloque.bottom - margen],
		[rectBloque.right - margen, rectBloque.bottom - margen]
	];
	for (const [x, y] of puntos) {
		expect(document.elementFromPoint(x, y)).toBe(frase);
	}
}

describe('ResumenDeVentas', () => {
	it('el contenedor de la frase no dibuja borde ni suma uno a la tarjeta', () => {
		render(ResumenDeVentas, {
			semana: rango(3, 92850, 3108300),
			mes: rango(5, 85200, 1000000),
			moneda
		});

		const contenedores = [...document.querySelectorAll('section > div > .texto-encima')].map(
			(frase) => frase.parentElement as HTMLElement
		);
		expect(contenedores).toHaveLength(2);
		for (const contenedor of contenedores) {
			expect(getComputedStyle(contenedor).borderTopWidth).toBe('0px');
			const resumen = contenedor.querySelector('.resumen') as HTMLElement;
			expect(getComputedStyle(resumen).borderTopWidth).toBe('1px');
		}
	});

	it('el dedo encuentra la frase de semana y mes en toda la tarjeta, sin tapar el enlace', async () => {
		const semana = rango(3, 92850, 3108300);
		const mes = rango(5, 85200, 1000000);
		const fraseSemana = 'Esta semana: 3 pedidos entregados, vendido $928.50, ganancia $310.83.';
		const fraseMes = 'Este mes: 5 pedidos entregados, vendido $852.00, ganancia $100.00.';
		const contenedor = document.createElement('div');
		document.body.appendChild(contenedor);
		try {
			for (const ancho of [320, 400]) {
				contenedor.style.width = `${ancho}px`;
				const vista = render(ResumenDeVentas, { semana, mes, moneda }, { baseElement: contenedor });
				const bloques = [...contenedor.querySelectorAll('section .resumen')] as HTMLElement[];
				expect(bloques).toHaveLength(2);
				const frases = bloques.map((bloque) => {
					const frase = [...contenedor.querySelectorAll('p')].find(
						(parrafo) => parrafo.textContent === (bloque === bloques[0] ? fraseSemana : fraseMes)
					) as HTMLElement;
					comprobarBloque(bloque, frase);
					return frase;
				});
				expect(frases[0].textContent).toBe(fraseSemana);
				expect(frases[1].textContent).toBe(fraseMes);
				const enlace = contenedor.querySelector('a.boton-secundario') as HTMLElement;
				const rectEnlace = enlace.getBoundingClientRect();
				expect(
					enlace.contains(
						document.elementFromPoint(
							rectEnlace.left + rectEnlace.width / 2,
							rectEnlace.top + rectEnlace.height / 2
						)
					)
				).toBe(true);
				expect((await axe.run(contenedor)).violations).toEqual([]);
				await vista.unmount();
			}
		} finally {
			contenedor.remove();
		}
	});

	it('avisa cuando no hay ventas en la semana ni en el mes', async () => {
		render(ResumenDeVentas, { semana: vacia, mes: vacia, moneda });

		await expect
			.element(page.getByText('Esta semana: ningún pedido entregado.'))
			.toBeInTheDocument();
		await expect.element(page.getByText('Este mes: ningún pedido entregado.')).toBeInTheDocument();
	});

	it('usa el singular con un pedido en la semana', async () => {
		render(ResumenDeVentas, {
			semana: rango(1, 92850, 3108300),
			mes: vacia,
			moneda
		});

		await expect
			.element(
				page.getByText('Esta semana: 1 pedido entregado, vendido $928.50, ganancia $310.83.')
			)
			.toBeInTheDocument();
	});

	it('usa el plural con varios pedidos en la semana', async () => {
		render(ResumenDeVentas, {
			semana: rango(3, 92850, 3108300),
			mes: vacia,
			moneda
		});

		await expect
			.element(
				page.getByText('Esta semana: 3 pedidos entregados, vendido $928.50, ganancia $310.83.')
			)
			.toBeInTheDocument();
	});

	it('muestra la línea del mes con uno y con varios', async () => {
		render(ResumenDeVentas, { semana: vacia, mes: rango(1, 85200, 1000000), moneda });
		await expect
			.element(page.getByText('Este mes: 1 pedido entregado, vendido $852.00, ganancia $100.00.'))
			.toBeInTheDocument();
	});

	it('muestra la línea del mes en plural', async () => {
		render(ResumenDeVentas, { semana: vacia, mes: rango(5, 85200, 1000000), moneda });
		await expect
			.element(page.getByText('Este mes: 5 pedidos entregados, vendido $852.00, ganancia $100.00.'))
			.toBeInTheDocument();
	});

	it('dice cuántos productos quedaron afuera de la ganancia en semana y mes', async () => {
		render(ResumenDeVentas, {
			semana: rango(1, 6000, 600000, 1),
			mes: rango(2, 9000, 400000, 3),
			moneda
		});

		await expect
			.element(
				page.getByText(
					'Esta semana: 1 pedido entregado, vendido $60.00, ' +
						'ganancia $60.00 sin contar 1 producto sin costo.'
				)
			)
			.toBeInTheDocument();
		await expect
			.element(
				page.getByText(
					'Este mes: 2 pedidos entregados, vendido $90.00, ' +
						'ganancia $40.00 sin contar 3 productos sin costo.'
				)
			)
			.toBeInTheDocument();
	});

	it('muestra Ver ventas por mes aunque la semana y el mes estén vacíos, y suena abrir', async () => {
		const reproducir = vi.spyOn(sonido, 'reproducir');
		render(ResumenDeVentas, { semana: vacia, mes: vacia, moneda });

		const enlace = page.getByRole('link', { name: M.ventas.verVentasPorMes });
		await expect.element(enlace).toBeInTheDocument();
		expect(enlace.element().getAttribute('href')).toBe('/ventas');
		expect(enlace.element().className).toContain('boton-secundario');
		const sinNavegar = (evento: Event) => evento.preventDefault();
		enlace.element().addEventListener('click', sinNavegar);
		await enlace.click();
		enlace.element().removeEventListener('click', sinNavegar);
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('abrir');
		reproducir.mockRestore();
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(ResumenDeVentas, {
			semana: rango(3, 92850, 3108300),
			mes: rango(5, 85200, 1000000),
			moneda
		});

		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('la frase de la semana aparece una sola vez para el lector', () => {
		render(ResumenDeVentas, {
			semana: rango(3, 92850, 3108300),
			mes: rango(5, 85200, 1000000),
			moneda
		});

		const recorrido = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
		const legibles: string[] = [];
		for (let nodo = recorrido.nextNode(); nodo; nodo = recorrido.nextNode()) {
			if (nodo.parentElement?.closest('[aria-hidden="true"]')) continue;
			if (nodo.textContent?.trim()) legibles.push(nodo.textContent.trim());
		}
		const frase = 'Esta semana: 3 pedidos entregados, vendido $928.50, ganancia $310.83.';
		expect(legibles.filter((texto) => texto === frase)).toHaveLength(1);
		expect(legibles).toContain(
			'Este mes: 5 pedidos entregados, vendido $852.00, ganancia $100.00.'
		);
	});

	it('muestra semana y mes en dos bloques con lo vendido y la ganancia destacada', async () => {
		render(ResumenDeVentas, {
			semana: rango(1, 6000, 600000, 1),
			mes: rango(2, 9000, 400000, 3),
			moneda
		});

		const bloques = [...document.querySelectorAll('section .resumen')] as HTMLElement[];
		expect(bloques).toHaveLength(2);
		expect(bloques[0].textContent).toContain(M.ventas.estaSemana);
		expect(bloques[1].textContent).toContain(M.ventas.esteMes);
		for (const bloque of bloques) {
			expect(bloque.textContent).toContain(M.ventas.etiquetaVendido);
			expect(bloque.textContent).toContain(M.ventas.etiquetaGanancia);
		}
		expect(bloques[0].textContent).toContain(M.ventas.sinCosto(1));
		expect(bloques[1].textContent).toContain(M.ventas.sinCosto(3));
		for (const bloque of bloques) {
			for (const hijo of [...bloque.children].slice(1)) {
				expect(getComputedStyle(hijo).borderTopWidth).toBe('0px');
			}
		}
		const cifras = [...document.querySelectorAll('section .resumen .cifra')] as HTMLElement[];
		expect(cifras).toHaveLength(4);
		const ganancias = [cifras[1], cifras[3]];
		const sonda = document.createElement('span');
		sonda.style.color = 'var(--color-accent-warm)';
		document.body.appendChild(sonda);
		for (const ganancia of ganancias) {
			expect(getComputedStyle(ganancia).fontSize).toBe(
				`${1.35 * parseFloat(getComputedStyle(document.documentElement).fontSize)}px`
			);
			expect(getComputedStyle(ganancia).fontWeight).toBe('700');
			expect(getComputedStyle(ganancia).color).toBe(getComputedStyle(sonda).color);
		}
		sonda.remove();
		expect((await axe.run(document.body)).violations).toEqual([]);
	});
});
