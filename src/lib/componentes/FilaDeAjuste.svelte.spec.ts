import '../../app.css';
import { page, userEvent } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { goto } from '$app/navigation';
import { iniciarToques } from '$lib/interfaz/toque';
import { M } from '$lib/mensajes/ui';
import Etiqueta from './iconos/Etiqueta.svelte';
import Olla from './iconos/Olla.svelte';
import FilaDeAjuste from './FilaDeAjuste.svelte';
import FilaDeLista from './FilaDeLista.svelte';

vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

let movimiento: string | null;
let soltar: (() => void) | undefined;

beforeEach(() => {
	movimiento = document.documentElement.getAttribute('data-movimiento');
	document.documentElement.setAttribute('data-movimiento', 'activo');
});

afterEach(() => {
	soltar?.();
	soltar = undefined;
	if (movimiento === null) document.documentElement.removeAttribute('data-movimiento');
	else document.documentElement.setAttribute('data-movimiento', movimiento);
	vi.clearAllMocks();
});

describe('FilaDeAjuste', () => {
	it('es un botón con el título y el valor en el nombre', async () => {
		render(FilaDeAjuste, {
			titulo: 'Moneda y precios',
			valor: 'Peso mexicano, recargo de 50 por ciento',
			destino: '/ajustes/precios'
		});
		await expect
			.element(
				page.getByRole('button', {
					name: 'Moneda y precios: Peso mexicano, recargo de 50 por ciento'
				})
			)
			.toBeInTheDocument();
	});

	it('sin valor el nombre es solo el título', async () => {
		render(FilaDeAjuste, { titulo: 'Respaldo', destino: '/ajustes/respaldo' });
		await expect.element(page.getByRole('button', { name: 'Respaldo' })).toBeInTheDocument();
	});

	it('al tocarla navega al destino', async () => {
		render(FilaDeAjuste, {
			titulo: 'Sonidos',
			valor: 'Activados',
			destino: '/ajustes/sonidos'
		});
		await page.getByRole('button', { name: 'Sonidos: Activados' }).click();
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/ajustes/sonidos');
	});

	it('la fila de Miga lleva su valor y navega a la pantalla de Miga', async () => {
		render(FilaDeAjuste, {
			titulo: M.ajustes.miga.titulo,
			valor: M.ajustes.miga.valor(true, 'sola'),
			destino: '/ajustes/miga'
		});
		await page.getByRole('button', { name: 'Miga: Con sonidos. Se mueve sola.' }).click();
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/ajustes/miga');
	});

	it('la fila de Actualizaciones lleva su valor y navega a la pantalla de Actualizaciones', async () => {
		render(FilaDeAjuste, {
			titulo: M.actualizaciones.titulo,
			valor: M.actualizaciones.disponible('0.9.0'),
			destino: '/ajustes/actualizaciones'
		});
		await page.getByRole('button', { name: 'Actualizaciones: Versión 0.9.0 disponible' }).click();
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/ajustes/actualizaciones');
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(FilaDeAjuste, {
			titulo: 'Aspecto',
			valor: 'Oscuro',
			destino: '/ajustes/aspecto'
		});
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('no tiene borde, radio ni fondo propios y mide al menos 56 px', async () => {
		render(FilaDeAjuste, {
			titulo: 'Moneda y precios',
			valor: 'Peso mexicano, recargo de 50 por ciento',
			destino: '/ajustes/precios'
		});
		const boton = page
			.getByRole('button', {
				name: 'Moneda y precios: Peso mexicano, recargo de 50 por ciento'
			})
			.element() as HTMLElement;
		const estilo = getComputedStyle(boton);
		expect(estilo.borderTopWidth).toBe('0px');
		expect(estilo.borderRadius).toBe('0px');
		expect(estilo.backgroundColor).toBe('rgba(0, 0, 0, 0)');
		expect(boton.getBoundingClientRect().height).toBeGreaterThanOrEqual(56);
	});

	it('pone el valor debajo del título y en texto secundario', async () => {
		render(FilaDeAjuste, {
			titulo: 'Moneda y precios',
			valor: 'Peso mexicano, recargo de 50 por ciento',
			destino: '/ajustes/precios'
		});
		const boton = page
			.getByRole('button', {
				name: 'Moneda y precios: Peso mexicano, recargo de 50 por ciento'
			})
			.element() as HTMLElement;
		const titulo = boton.querySelector('.titulo') as HTMLElement;
		const valor = boton.querySelector('.valor') as HTMLElement;
		expect(valor.getBoundingClientRect().top).toBeGreaterThanOrEqual(
			titulo.getBoundingClientRect().bottom
		);
		const sonda = document.createElement('span');
		sonda.style.color = 'var(--color-text-secondary)';
		document.body.appendChild(sonda);
		expect(getComputedStyle(valor).color).toBe(getComputedStyle(sonda).color);
		expect(getComputedStyle(valor).textWrap).toBe('pretty');
		sonda.remove();
	});

	it('el foco se ve entero dentro del bloque', async () => {
		render(FilaDeAjuste, { titulo: 'Respaldo', destino: '/ajustes/respaldo' });
		const boton = page.getByRole('button', { name: 'Respaldo' }).element() as HTMLElement;
		await userEvent.tab();
		expect(document.activeElement).toBe(boton);
		expect(boton.matches(':focus-visible')).toBe(true);
		expect(getComputedStyle(boton).outlineOffset).toBe('-2px');
	});

	it('el ícono va a la izquierda del título, suelto y del color de acento, sin cambiar el nombre', () => {
		render(FilaDeAjuste, {
			titulo: 'Lista de precios',
			icono: Etiqueta,
			destino: '/lista-de-precios'
		});
		const boton = page.getByRole('button', { name: 'Lista de precios' }).element() as HTMLElement;
		const icono = boton.querySelector('svg[data-gesto="etiqueta"]') as SVGElement;
		expect(icono).not.toBeNull();
		expect(icono.getAttribute('aria-hidden')).toBe('true');
		expect(icono.getBoundingClientRect().right).toBeLessThanOrEqual(
			boton.querySelector('.titulo')!.getBoundingClientRect().left
		);
		expect(getComputedStyle(icono).flexShrink).toBe('0');
		expect(getComputedStyle(icono).backgroundColor).toBe('rgba(0, 0, 0, 0)');
		expect(getComputedStyle(icono).borderRadius).toBe('0px');
		expect(icono.getBoundingClientRect().width).toBeCloseTo(
			1.5 * parseFloat(getComputedStyle(boton).fontSize),
			1
		);
		const sonda = document.createElement('span');
		sonda.style.color = 'var(--color-accent)';
		document.body.appendChild(sonda);
		expect(getComputedStyle(icono).color).toBe(getComputedStyle(sonda).color);
		sonda.remove();
	});

	it('con ícono el texto empieza donde el de FilaDeLista con dibujo', () => {
		const bloque = document.createElement('ul');
		bloque.className = 'bloque';
		bloque.style.width = '320px';
		document.body.appendChild(bloque);
		try {
			render(
				FilaDeAjuste,
				{ titulo: 'Olla', icono: Olla, destino: '/pedidos/preparar' },
				{ baseElement: bloque }
			);
			render(
				FilaDeLista,
				{ texto: 'Galletas', dibujo: 'galleta', destino: '/recetas/galletas' },
				{ baseElement: bloque }
			);
			const textoAjuste = bloque.querySelector('.titulo')!.getBoundingClientRect().left;
			const textoLista = bloque.querySelector('.principal')!.getBoundingClientRect().left;
			expect(Math.abs(textoAjuste - textoLista)).toBeLessThan(1);
		} finally {
			bloque.remove();
		}
	});

	it('sin ícono la fila se ve como hoy y la flecha sigue animando', () => {
		render(FilaDeAjuste, { titulo: 'Respaldo', destino: '/ajustes/respaldo' });
		const boton = page.getByRole('button', { name: 'Respaldo' }).element() as HTMLElement;
		const dibujos = [...boton.querySelectorAll('svg')];
		expect(dibujos).toHaveLength(1);
		expect(dibujos[0].getAttribute('data-gesto')).toBe('chevron-derecha');
		const titulo = boton.querySelector('.titulo') as HTMLElement;
		expect(titulo.getBoundingClientRect().left).toBeCloseTo(
			boton.getBoundingClientRect().left + parseFloat(getComputedStyle(boton).paddingLeft),
			1
		);
		soltar = iniciarToques(document.documentElement);
		boton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		const nombres = boton
			.getAnimations({ subtree: true })
			.filter((animacion) => animacion instanceof CSSAnimation)
			.map((animacion) => animacion.animationName);
		expect(nombres).toContain('gesto-chevron-derecha');
	});

	it('al tocarla corre el gesto del ícono de la izquierda y no el de la flecha', () => {
		render(FilaDeAjuste, {
			titulo: 'Recetas que lo llevan',
			icono: Olla,
			destino: '/ingredientes/1/recetas'
		});
		const boton = page
			.getByRole('button', { name: 'Recetas que lo llevan' })
			.element() as HTMLElement;
		soltar = iniciarToques(document.documentElement);
		boton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		const nombres = boton
			.getAnimations({ subtree: true })
			.filter((animacion) => animacion instanceof CSSAnimation)
			.map((animacion) => animacion.animationName);
		expect(nombres).toContain('gesto-olla');
		expect(nombres).not.toContain('gesto-chevron-derecha');
	});

	it('en el mismo bloque los títulos quedan alineados entre sí', () => {
		const bloque = document.createElement('ul');
		bloque.className = 'bloque';
		document.body.appendChild(bloque);
		try {
			render(
				FilaDeAjuste,
				{ titulo: 'Olla', icono: Olla, destino: '/pedidos/preparar' },
				{ baseElement: bloque }
			);
			render(
				FilaDeAjuste,
				{ titulo: 'Lista de precios', icono: Etiqueta, destino: '/lista-de-precios' },
				{ baseElement: bloque }
			);
			const titulos = [...bloque.querySelectorAll('.titulo')].map(
				(titulo) => titulo.getBoundingClientRect().left
			);
			expect(titulos).toHaveLength(2);
			expect(titulos[0]).toBeCloseTo(titulos[1], 1);
		} finally {
			bloque.remove();
		}
	});

	it('a 320 px con título y valor largos no desborda y el ícono mide lo mismo', () => {
		const contenedor = document.createElement('div');
		contenedor.style.width = '320px';
		document.body.appendChild(contenedor);
		try {
			render(
				FilaDeAjuste,
				{
					titulo: 'Configuración de medidas y precios de venta',
					valor:
						'Peso mexicano, recargo de cincuenta por ciento sobre el costo de los ingredientes',
					icono: Etiqueta,
					destino: '/ajustes/precios'
				},
				{ baseElement: contenedor }
			);
			const boton = contenedor.querySelector('button') as HTMLElement;
			const icono = boton.querySelector('svg[data-gesto="etiqueta"]') as SVGElement;
			expect(boton.getBoundingClientRect().width).toBeLessThanOrEqual(320);
			expect(boton.scrollWidth).toBeLessThanOrEqual(boton.clientWidth);
			for (const texto of boton.querySelectorAll('.titulo, .valor')) {
				expect(texto.getBoundingClientRect().right).toBeLessThanOrEqual(
					boton.getBoundingClientRect().right
				);
			}
			expect(icono.getBoundingClientRect().width).toBeCloseTo(
				1.5 * parseFloat(getComputedStyle(boton).fontSize),
				1
			);
		} finally {
			contenedor.remove();
		}
	});

	it('con ícono no tiene violaciones de accesibilidad', async () => {
		render(FilaDeAjuste, {
			titulo: 'Aspecto',
			valor: 'Oscuro',
			icono: Etiqueta,
			destino: '/ajustes/aspecto'
		});
		expect((await axe.run(document.body)).violations).toEqual([]);
	});
});
