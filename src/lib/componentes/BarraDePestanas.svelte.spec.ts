import '../../app.css';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import BarraDePestanas from './BarraDePestanas.svelte';
import { sonido } from '$lib/sonido/sonido';

afterEach(async () => {
	document.documentElement.removeAttribute('data-tema');
	await page.viewport(414, 896);
});

const casosConfiguracion = ['claro', 'oscuro', 'contraste'].flatMap((tema) => [
	{ tema, seleccionada: false, estado: 'sin seleccionar' },
	{ tema, seleccionada: true, estado: 'seleccionada' }
]);

describe('BarraDePestanas.svelte', () => {
	it('muestra cinco pestañas', async () => {
		render(BarraDePestanas);

		expect(document.querySelectorAll('button')).toHaveLength(5);
	});

	it('muestra las cinco pestañas en el orden de Inicio a Configuración', () => {
		render(BarraDePestanas);

		expect(
			[...document.querySelectorAll('button .etiqueta')].map((etiqueta) => etiqueta.textContent)
		).toEqual(['Inicio', 'Pedidos', 'Recetas', 'Compras', 'Configuración']);
	});

	it('nombra la pestaña activa de Recetas exactamente', async () => {
		render(BarraDePestanas, { seccionActiva: 'Recetas' });

		await expect
			.element(page.getByRole('button', { name: 'Recetas, seleccionada' }))
			.toBeInTheDocument();
	});

	it('da nombre propio a la barra y sigue anunciando la pestaña activa', async () => {
		render(BarraDePestanas, { seccionActiva: 'Recetas' });

		const nav = document.querySelector('nav') as HTMLElement;
		expect(nav.style.getPropertyValue('view-transition-name')).toBe('barra-pestanas');
		await expect
			.element(page.getByRole('button', { name: 'Recetas, seleccionada' }))
			.toBeInTheDocument();
	});

	it('nombra una pestaña no seleccionada sin seleccionada', async () => {
		render(BarraDePestanas, { seccionActiva: 'Recetas' });

		await expect.element(page.getByRole('button', { name: 'Configuración' })).toBeInTheDocument();
	});

	it('no escribe pestaña dentro del nombre accesible', async () => {
		render(BarraDePestanas, { seccionActiva: 'Recetas' });

		document.querySelectorAll('button').forEach((boton) => {
			expect(boton.getAttribute('aria-label')).not.toContain('pestaña');
		});
	});

	it('describe las cinco pestañas como pestañas', async () => {
		render(BarraDePestanas, { seccionActiva: 'Recetas' });

		document.querySelectorAll('button').forEach((boton) => {
			expect(boton.getAttribute('aria-roledescription')).toBe('pestaña');
		});
	});

	it('reproduce al tocar una pestaña no activa', async () => {
		const reproducir = vi.spyOn(sonido, 'reproducir');
		render(BarraDePestanas, { seccionActiva: 'Recetas' });

		await page.getByRole('button', { name: 'Configuración' }).click();

		expect(reproducir).toHaveBeenCalledWith('seccion');
		reproducir.mockRestore();
	});

	it('desde una pantalla interna la pestaña activa vuelve a su lista', async () => {
		const reproducir = vi.spyOn(sonido, 'reproducir');
		render(BarraDePestanas, { seccionActiva: 'Recetas', rutaActual: '/recetas/galletas/ver' });

		await page.getByRole('button', { name: 'Recetas, seleccionada' }).click();

		expect(reproducir).toHaveBeenCalledWith('seccion');
		reproducir.mockRestore();
	});

	it('no reproduce al tocar la pestaña activa en su lista', async () => {
		const reproducir = vi.spyOn(sonido, 'reproducir');
		render(BarraDePestanas, { seccionActiva: 'Recetas', rutaActual: '/recetas' });

		await page.getByRole('button', { name: 'Recetas, seleccionada' }).click();

		expect(reproducir).not.toHaveBeenCalled();
		reproducir.mockRestore();
	});

	it('no usa roles ni estados de pestaña ARIA', async () => {
		render(BarraDePestanas, { seccionActiva: 'Recetas' });

		const botones = document.querySelectorAll('button');
		botones.forEach((boton) => {
			expect(boton.getAttribute('role')).not.toBe('tab');
			expect(boton.hasAttribute('aria-selected')).toBe(false);
			expect(boton.hasAttribute('aria-current')).toBe(false);
		});
	});

	it('mantiene cada pestaña en un área de toque de al menos 44 píxeles', async () => {
		render(BarraDePestanas);

		document.querySelectorAll('button').forEach((boton) => {
			const rect = boton.getBoundingClientRect();
			expect(rect.width).toBeGreaterThanOrEqual(44);
			expect(rect.height).toBeGreaterThanOrEqual(44);
		});
	});

	it('oculta la barra con el teclado abierto y la muestra al cerrarlo', async () => {
		render(BarraDePestanas);
		const barra = document.querySelector('nav');
		expect(barra?.hidden).toBe(false);

		const alturaInicial = window.innerHeight;
		Object.defineProperty(window, 'innerHeight', {
			value: Math.floor(alturaInicial * 0.5),
			configurable: true
		});
		window.dispatchEvent(new Event('resize'));
		await expect.poll(() => barra?.hidden).toBe(true);
		// Con el lugar de la barra reservado, la página se corre al tocar un botón
		// pegado al teclado y el toque se pierde.
		expect(parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom)).toBeLessThan(
			20
		);

		Object.defineProperty(window, 'innerHeight', { value: alturaInicial, configurable: true });
		window.dispatchEvent(new Event('resize'));
		await expect.poll(() => barra?.hidden).toBe(false);
	});

	it('distingue la sección activa por el icono relleno', async () => {
		render(BarraDePestanas, { seccionActiva: 'Compras' });

		const activa =
			document
				.querySelector('button[aria-label="Compras, seleccionada"] svg path')
				?.getAttribute('d') ?? '';
		expect(activa).toContain('M230.14,58.87');
		const inactiva =
			document.querySelector('button[aria-label="Inicio"] svg path')?.getAttribute('d') ?? '';
		expect(inactiva).toContain('M222.14,105.85');
		expect(inactiva).not.toContain('M224,120v96');
	});

	it('muestra la casa rellena cuando Inicio está seleccionada', () => {
		render(BarraDePestanas, { seccionActiva: 'Inicio' });

		const activa =
			document
				.querySelector('button[aria-label="Inicio, seleccionada"] svg path')
				?.getAttribute('d') ?? '';
		expect(activa).toContain('M224,120v96');
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(BarraDePestanas);

		const resultado = await axe.run(document.body);
		expect(resultado.violations).toEqual([]);
	});

	it('marca la pestaña activa con un borde superior de 3 px del acento', async () => {
		render(BarraDePestanas, { seccionActiva: 'Recetas' });

		const activa = page
			.getByRole('button', { name: 'Recetas, seleccionada' })
			.element() as HTMLElement;
		const inactiva = page.getByRole('button', { name: 'Configuración' }).element() as HTMLElement;
		expect(getComputedStyle(activa).borderTopWidth).toBe('3px');
		expect(getComputedStyle(inactiva).borderTopWidth).toBe('3px');
		expect(getComputedStyle(inactiva).borderTopColor).toBe('rgba(0, 0, 0, 0)');
		const sonda = document.createElement('span');
		sonda.style.color = 'var(--color-accent)';
		document.body.appendChild(sonda);
		expect(getComputedStyle(activa).borderTopColor).toBe(getComputedStyle(sonda).color);
		sonda.remove();
	});

	it('al montar no corre ningún gesto', () => {
		const raiz = document.documentElement;
		const previo = raiz.getAttribute('data-movimiento');
		raiz.setAttribute('data-movimiento', 'activo');
		try {
			render(BarraDePestanas, { seccionActiva: 'Recetas' });

			expect(document.querySelectorAll('[data-tocado]')).toHaveLength(0);
			expect(
				document.body
					.getAnimations({ subtree: true })
					.filter((animacion) => animacion instanceof CSSAnimation)
			).toEqual([]);
		} finally {
			if (previo === null) raiz.removeAttribute('data-movimiento');
			else raiz.setAttribute('data-movimiento', previo);
		}
	});

	it('al cambiar de sección por otro camino corre solo el gesto de la nueva pestaña', async () => {
		const raiz = document.documentElement;
		const previo = raiz.getAttribute('data-movimiento');
		raiz.setAttribute('data-movimiento', 'activo');
		try {
			const vista = render(BarraDePestanas, { seccionActiva: 'Recetas' });
			await vista.rerender({ seccionActiva: 'Compras' });

			const botones = [...document.querySelectorAll('button')];
			const animacionesPorBoton = botones.map((boton) =>
				boton.querySelector('svg')!.getAnimations({ subtree: true })
			);
			expect(animacionesPorBoton[3]).toHaveLength(1);
			expect((animacionesPorBoton[3][0] as CSSAnimation).animationName).toBe('gesto-carrito');
			for (const [indice, animaciones] of animacionesPorBoton.entries()) {
				if (indice !== 3) expect(animaciones, `pestaña ${indice}`).toEqual([]);
			}
			expect(document.querySelectorAll('.icono-pulso')).toHaveLength(0);
		} finally {
			if (previo === null) raiz.removeAttribute('data-movimiento');
			else raiz.setAttribute('data-movimiento', previo);
		}
	});

	it('con el botón ya marcado no se reinicia el gesto al cambiar de sección', async () => {
		const raiz = document.documentElement;
		const previo = raiz.getAttribute('data-movimiento');
		raiz.setAttribute('data-movimiento', 'activo');
		try {
			const vista = render(BarraDePestanas, { seccionActiva: 'Recetas' });
			const compras = document.querySelector('button[aria-label="Compras"]') as HTMLElement;
			compras.setAttribute('data-tocado', '');
			const animacion = compras.querySelector('svg')!.getAnimations({ subtree: true })[0];
			animacion.pause();
			animacion.currentTime = 150;
			await vista.rerender({ seccionActiva: 'Compras' });

			expect(animacion.currentTime).toBe(150);
			expect(compras.hasAttribute('data-tocado')).toBe(true);
		} finally {
			document
				.querySelectorAll('[data-tocado]')
				.forEach((elemento) => elemento.removeAttribute('data-tocado'));
			if (previo === null) raiz.removeAttribute('data-movimiento');
			else raiz.setAttribute('data-movimiento', previo);
		}
	});

	it('conserva el borde fino de la barra y parte la etiqueta en cualquier punto', async () => {
		render(BarraDePestanas);

		const nav = document.querySelector('nav') as HTMLElement;
		expect(getComputedStyle(nav).borderTopWidth).toBe('1px');
		const boton = document.querySelector('button') as HTMLElement;
		const etiqueta = boton.querySelector('span') as HTMLElement;
		expect(getComputedStyle(etiqueta).overflowWrap).toBe('anywhere');
		expect(getComputedStyle(etiqueta).textWrap).toBe('balance');
		expect(getComputedStyle(boton).fontSize).toBe('14px');
	});

	it('corta las etiquetas de las pestañas por sílabas con guion', async () => {
		render(BarraDePestanas);

		document.querySelectorAll('button .etiqueta').forEach((etiqueta) => {
			expect(getComputedStyle(etiqueta).hyphens).toBe('auto');
		});
	});

	it.each(casosConfiguracion)(
		'en el tema $tema a 360 píxeles Configuración $estado ocupa un solo renglón y no desborda su celda',
		async ({ tema, seleccionada }) => {
			document.documentElement.setAttribute('data-tema', tema);
			await page.viewport(360, 896);
			render(BarraDePestanas, {
				seccionActiva: seleccionada ? 'Configuración' : 'Recetas'
			});
			await document.fonts.ready;

			const boton = page
				.getByRole('button', {
					name: seleccionada ? 'Configuración, seleccionada' : 'Configuración'
				})
				.element() as HTMLElement;
			const etiqueta = boton.querySelector('.etiqueta') as HTMLElement;
			const renglon = parseFloat(getComputedStyle(boton).lineHeight);
			expect(etiqueta.getBoundingClientRect().height).toBeLessThanOrEqual(renglon + 1);
			expect(etiqueta.scrollWidth).toBeLessThanOrEqual(boton.clientWidth + 1);
			expect(etiqueta.getBoundingClientRect().right).toBeLessThanOrEqual(
				boton.getBoundingClientRect().right + 1
			);
		}
	);

	it('a 360 píxeles los cinco nombres entran en un renglón y cada botón mide 44 o más', async () => {
		await page.viewport(360, 896);
		render(BarraDePestanas, { seccionActiva: 'Configuración' });
		await document.fonts.ready;

		const botones = [...document.querySelectorAll('nav button')] as HTMLElement[];
		expect(botones).toHaveLength(5);
		for (const boton of botones) {
			const etiqueta = boton.querySelector('.etiqueta') as HTMLElement;
			const renglon = parseFloat(getComputedStyle(boton).lineHeight);
			expect(etiqueta.getBoundingClientRect().height).toBeLessThanOrEqual(renglon + 1);
			expect(boton.getBoundingClientRect().width).toBeGreaterThanOrEqual(44);
		}
		const lista = document.querySelector('nav ul') as HTMLElement;
		expect(lista.scrollWidth).toBeLessThanOrEqual(360);
	});

	it('no queda el pulso de icono ni sigue la consulta del sistema', () => {
		const reglas = Array.from(document.styleSheets).flatMap((hoja) => Array.from(hoja.cssRules));
		expect(
			reglas.some(
				(regla) => regla instanceof CSSStyleRule && regla.selectorText.includes('icono-pulso')
			)
		).toBe(false);
		expect(
			reglas.some(
				(regla) =>
					regla instanceof CSSMediaRule && regla.conditionText.includes('prefers-reduced-motion')
			)
		).toBe(false);
	});
});
