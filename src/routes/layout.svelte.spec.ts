import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRawSnippet, tick, type Snippet } from 'svelte';
import { render } from 'vitest-browser-svelte';
import Layout from './+layout.svelte';
import { avisar, obtenerAvisoVisible, resetearAvisoVisible } from '$lib/a11y/avisar.svelte';
import { enfocarLlegada, prepararLlegada } from '$lib/a11y/foco';
import { guardarAnimaciones, leerAnimaciones } from '$lib/aspecto/movimiento';
import { temporizador } from '$lib/cocina/temporizador.svelte';
import { db } from '$lib/datos/db';
import { reiniciarRecorrido, paradaDeVuelta } from '$lib/navegacion/recorrido';
import { marcarProximaComoVolver } from '$lib/navegacion/transicion';
import { esperar } from '$lib/pruebas/esperar';
import { musica } from '$lib/sonido/musica';
import { reproductorDeAudio } from '$lib/sonido/reproductor';
import { sonido } from '$lib/sonido/sonido';

const ruta = vi.hoisted(() => ({ pathname: '/', search: '', href: '/' }));
const escuchas = vi.hoisted(() => new Set<() => void>());
vi.mock('$app/state', async () => {
	const { createSubscriber } = await import('svelte/reactivity');
	const suscribir = createSubscriber((update) => {
		escuchas.add(update);
		return () => {
			escuchas.delete(update);
		};
	});
	return {
		page: {
			get url() {
				suscribir();
				return ruta;
			}
		}
	};
});

const navegar = (pathname: string, search = '') => {
	ruta.pathname = pathname;
	ruta.search = search;
	ruta.href = pathname + search;
	for (const escucha of [...escuchas]) escucha();
};

const vigilar = vi.hoisted(() => vi.fn(() => vi.fn()));
const vigilarCopias = vi.hoisted(() => vi.fn(() => vi.fn()));
const vigilarActualizaciones = vi.hoisted(() =>
	vi.fn((libre: () => boolean) => vi.fn(() => libre))
);
const cortarEscucha = vi.hoisted(() => vi.fn());
const abrirDesdeAviso = vi.hoisted(() =>
	vi.fn<(abrir: (destino: string) => void) => () => void>(() => cortarEscucha)
);
const trasNavegar = vi.hoisted(() =>
	vi.fn((callback: () => void) => {
		callback();
	})
);
const alNavegar = vi.hoisted(() => vi.fn());
const irA = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock('$lib/recordatorios/recordatorios', () => ({
	esNativo: () => false,
	pedirPermisoDeAvisos: async () => false,
	vigilarRecordatorios: vigilar,
	escucharToquesDeAvisos: abrirDesdeAviso
}));
vi.mock('$lib/datos/copia-automatica', () => ({ vigilarCopias }));
vi.mock('$lib/actualizacion/vigilar', () => ({ vigilarActualizaciones }));
vi.mock('$app/navigation', async (importOriginal) => ({
	...(await importOriginal<typeof import('$app/navigation')>()),
	afterNavigate: trasNavegar,
	onNavigate: alNavegar,
	goto: irA
}));

const reproducir = vi.fn(async () => undefined);
const espiarCargar = () => vi.spyOn(reproductorDeAudio, 'cargar').mockReturnValue({ reproducir });
const children = (() => undefined) as unknown as Snippet;

beforeEach(() => {
	vi.spyOn(musica, 'abrir').mockImplementation(() => undefined);
	vi.spyOn(musica, 'pausar').mockImplementation(() => undefined);
	vi.spyOn(musica, 'volver').mockImplementation(() => undefined);
});

afterEach(() => {
	if (vi.isFakeTimers()) vi.useRealTimers();
	delete (document as unknown as { visibilityState?: string }).visibilityState;
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	reproducir.mockClear();
	vigilar.mockClear();
	vigilarCopias.mockClear();
	vigilarActualizaciones.mockClear();
	abrirDesdeAviso.mockClear();
	cortarEscucha.mockClear();
	trasNavegar.mockClear();
	alNavegar.mockClear();
	irA.mockClear();
	prepararLlegada(null);
	reiniciarRecorrido();
	resetearAvisoVisible();
	navegar('/');
});

describe('+layout.svelte', () => {
	it('aplica los sonidos apagados antes de que la barra reproduzca', async () => {
		await db.ajustes.update(1, { sonidos: false });
		sonido.habilitar(false);
		const habilitar = vi.spyOn(sonido, 'habilitar');
		espiarCargar();
		render(Layout, { children });

		await esperar(() => expect(habilitar).toHaveBeenCalledWith(false));
		await page.getByRole('button', { name: 'Configuración' }).click();

		expect(reproducir).not.toHaveBeenCalled();
	});

	it('aplica los sonidos encendidos antes de que la barra reproduzca', async () => {
		await db.ajustes.update(1, { sonidos: true });
		sonido.habilitar(true);
		const habilitar = vi.spyOn(sonido, 'habilitar');
		espiarCargar();
		render(Layout, { children });

		await esperar(() => expect(habilitar).toHaveBeenCalledWith(true));
		await page.getByRole('button', { name: 'Configuración' }).click();

		expect(reproducir).toHaveBeenCalledOnce();
	});

	it('apaga los sonidos cuando cambia la base sin volver a montar el layout', async () => {
		await db.ajustes.update(1, { sonidos: true });
		sonido.habilitar(true);
		const habilitar = vi.spyOn(sonido, 'habilitar');
		espiarCargar();
		render(Layout, { children });

		await esperar(() => expect(habilitar).toHaveBeenCalledWith(true));
		habilitar.mockClear();
		await db.ajustes.update(1, { sonidos: false });

		await esperar(() => expect(habilitar).toHaveBeenCalledWith(false));
	});

	it('mantiene las dos regiones de anuncio en el árbol de accesibilidad', () => {
		render(Layout, { children });

		const educada = document.getElementById('live-polite');
		const urgente = document.getElementById('live-assertive');

		expect(educada?.getAttribute('aria-live')).toBe('polite');
		expect(educada?.getAttribute('aria-atomic')).toBe('true');
		expect(educada?.getAttribute('class')).toBe('sr-only');
		expect(urgente?.getAttribute('aria-live')).toBe('assertive');
		expect(urgente?.getAttribute('aria-atomic')).toBe('true');
		expect(urgente?.getAttribute('role')).toBe('alert');
		expect(urgente?.getAttribute('class')).toBe('sr-only');
		expect(educada?.textContent).toBe('');
		expect(urgente?.textContent).toBe('');
	});

	it('trae a la vista el control que recibe el foco, sin desplazamiento suave', async () => {
		render(Layout, { children });
		const boton = page.getByRole('button', { name: 'Configuración' }).element() as HTMLElement;
		const scrollIntoView = vi.spyOn(boton, 'scrollIntoView').mockImplementation(() => undefined);

		boton.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));

		expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
	});

	it('vigila y escucha los avisos al montar, y corta ambos al desmontar', async () => {
		const cortarVigilia = vi.fn();
		vigilar.mockReturnValueOnce(cortarVigilia);
		const vista = render(Layout, { children });

		expect(vigilar).toHaveBeenCalledOnce();
		expect(abrirDesdeAviso).toHaveBeenCalledOnce();

		cortarEscucha.mockClear();
		await vista.unmount();
		expect(cortarVigilia).toHaveBeenCalledOnce();
		expect(cortarEscucha).toHaveBeenCalledOnce();
	});

	it('vigila la copia automática al montar y la suelta al desmontar', async () => {
		const cortarCopias = vi.fn();
		vigilarCopias.mockReturnValueOnce(cortarCopias);
		const vista = render(Layout, { children });

		expect(vigilarCopias).toHaveBeenCalledOnce();
		await vista.unmount();
		expect(cortarCopias).toHaveBeenCalledOnce();
	});

	it('abre con goto el destino del aviso tocado', () => {
		render(Layout, { children });
		const abrir = abrirDesdeAviso.mock.calls[0][0];

		abrir('/pedidos/p1');

		expect(irA).toHaveBeenCalledWith('/pedidos/p1');
	});

	it('muestra en la tarjeta flotante el aviso enviado al canal central', async () => {
		render(Layout, { children });
		avisar('Aviso de prueba.');

		await expect
			.element(
				page.getByRole('paragraph', { includeHidden: true }).filter({ hasText: 'Aviso de prueba.' })
			)
			.toHaveAttribute('aria-hidden', 'true');
		expect(obtenerAvisoVisible()?.mensaje).toBe('Aviso de prueba.');
	});

	it('marca Recetas en la barra al abrir una decoración', async () => {
		ruta.pathname = '/decoraciones/d1';
		render(Layout, { children });

		await expect
			.element(page.getByRole('button', { name: 'Recetas, seleccionada', exact: true }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: 'Pedidos', exact: true }))
			.toBeInTheDocument();
	});

	it('marca Compras en la barra al abrir un ingrediente', async () => {
		ruta.pathname = '/ingredientes/i1';
		render(Layout, { children });

		await expect
			.element(page.getByRole('button', { name: 'Compras, seleccionada', exact: true }))
			.toBeInTheDocument();
	});

	it('vuelve a montar la pantalla al pasar de una ficha a otra del mismo tipo', async () => {
		let montajes = 0;
		const contenido = createRawSnippet(() => ({
			render: () => '<p>ficha</p>',
			setup: () => {
				montajes += 1;
			}
		}));
		navegar('/pedidos/a');
		render(Layout, { children: contenido });

		expect(montajes).toBe(1);
		navegar('/pedidos/b');
		await tick();

		expect(montajes).toBe(2);
	});

	it('no vuelve a montar la pantalla al cambiar solo la consulta', async () => {
		let montajes = 0;
		const contenido = createRawSnippet(() => ({
			render: () => '<p>ficha</p>',
			setup: () => {
				montajes += 1;
			}
		}));
		navegar('/pedidos/a');
		render(Layout, { children: contenido });

		expect(montajes).toBe(1);
		navegar('/pedidos/a', '?tandas=2');
		await tick();

		expect(montajes).toBe(1);
	});

	it('vuelve a montar la raíz de una pestaña cuando cambia el día al volver a verse', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 8, 1, 12));
		Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
		let montajes = 0;
		const contenido = createRawSnippet(() => ({
			render: () => '<h1 tabindex="-1">Inicio</h1>',
			setup: () => {
				montajes += 1;
			}
		}));
		navegar('/');
		render(Layout, { children: contenido });
		expect(montajes).toBe(1);

		vi.setSystemTime(new Date(2026, 8, 2, 9));
		document.dispatchEvent(new Event('visibilitychange'));
		await tick();

		expect(montajes).toBe(2);
		expect(document.activeElement).toBe(document.querySelector('h1'));
	});

	it('no vuelve a montar la raíz de una pestaña con el mismo día', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 8, 1, 12));
		Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
		let montajes = 0;
		const contenido = createRawSnippet(() => ({
			render: () => '<h1 tabindex="-1">Inicio</h1>',
			setup: () => {
				montajes += 1;
			}
		}));
		navegar('/');
		render(Layout, { children: contenido });

		vi.setSystemTime(new Date(2026, 8, 1, 20));
		document.dispatchEvent(new Event('visibilitychange'));
		await tick();

		expect(montajes).toBe(1);
	});

	it.each(['/pedidos/pendientes', '/pedidos/por-cobrar', '/pedidos/entregados', '/pedidos/p1'])(
		'vuelve a montar %s cuando cambia el día al volver a verse',
		async (ruta) => {
			vi.useFakeTimers({ toFake: ['Date'] });
			vi.setSystemTime(new Date(2026, 8, 1, 12));
			Object.defineProperty(document, 'visibilityState', {
				configurable: true,
				value: 'visible'
			});
			let montajes = 0;
			const contenido = createRawSnippet(() => ({
				render: () => '<h1 tabindex="-1">Pedidos</h1>',
				setup: () => {
					montajes += 1;
				}
			}));
			navegar(ruta);
			render(Layout, { children: contenido });
			expect(montajes).toBe(1);

			vi.setSystemTime(new Date(2026, 8, 2, 9));
			document.dispatchEvent(new Event('visibilitychange'));
			await tick();

			expect(montajes).toBe(2);
			expect(document.activeElement).toBe(document.querySelector('h1'));
		}
	);

	it.each(['/pedidos/nuevo', '/pedidos/p1/editar', '/pedidos/p1/productos'])(
		'no vuelve a montar %s aunque cambie el día',
		async (ruta) => {
			vi.useFakeTimers({ toFake: ['Date'] });
			vi.setSystemTime(new Date(2026, 8, 1, 12));
			Object.defineProperty(document, 'visibilityState', {
				configurable: true,
				value: 'visible'
			});
			let montajes = 0;
			const contenido = createRawSnippet(() => ({
				render: () => '<h1 tabindex="-1">Pedido</h1>',
				setup: () => {
					montajes += 1;
				}
			}));
			navegar(ruta);
			render(Layout, { children: contenido });

			vi.setSystemTime(new Date(2026, 8, 2, 9));
			document.dispatchEvent(new Event('visibilitychange'));
			await tick();

			expect(montajes).toBe(1);
		}
	);

	it('arranca la vigilancia de actualizaciones y la corta al desmontar', async () => {
		const cortarActualizaciones = vi.fn();
		vigilarActualizaciones.mockReturnValueOnce(cortarActualizaciones);
		const vista = render(Layout, { children });

		expect(vigilarActualizaciones).toHaveBeenCalledOnce();
		expect(typeof vigilarActualizaciones.mock.calls[0][0]).toBe('function');

		await vista.unmount();
		expect(cortarActualizaciones).toHaveBeenCalledOnce();
	});

	it('libre es falso con el temporizador corriendo y fuera de la raíz de una pestaña', () => {
		navegar('/');
		render(Layout, { children });
		const libre = vigilarActualizaciones.mock.calls[0][0];
		expect(libre()).toBe(true);

		try {
			temporizador.estado = 'corriendo';
			expect(libre()).toBe(false);
		} finally {
			temporizador.estado = 'inactivo';
		}

		navegar('/ajustes/actualizaciones');
		expect(libre()).toBe(false);
	});

	it('registra el paso y prepara la llegada al navegar, también con el movimiento apagado', async () => {
		const animaciones = leerAnimaciones();
		guardarAnimaciones('desactivadas');
		try {
			const contenido = createRawSnippet(() => ({
				render: () =>
					'<div><h1 tabindex="-1">Pedido de María</h1>' +
					'<button data-abre="/clientes/c2">María</button></div>',
				setup: () => undefined
			}));
			navegar('/pedidos/p1');
			render(Layout, { children: contenido });
			const registrar = alNavegar.mock.calls[0][0];

			registrar({
				from: { url: new URL('http://localhost/pedidos/p1') },
				to: { url: new URL('http://localhost/clientes/c2') },
				type: 'goto',
				complete: Promise.resolve()
			});
			expect(paradaDeVuelta('/pedidos', 'Pedidos')).toEqual({
				ruta: '/pedidos/p1',
				nombre: 'Pedido de María'
			});

			marcarProximaComoVolver();
			registrar({
				from: { url: new URL('http://localhost/clientes/c2') },
				to: { url: new URL('http://localhost/pedidos/p1') },
				type: 'goto',
				complete: Promise.resolve()
			});
			enfocarLlegada();
			expect(document.activeElement).toBe(document.querySelector('[data-abre]'));
		} finally {
			guardarAnimaciones(animaciones);
		}
	});

	it.each(['/', '/pedidos', '/recetas', '/compras', '/ajustes'])(
		'dibuja el borde de mantel en %s',
		(ruta) => {
			navegar(ruta);
			render(Layout, { children });

			expect(document.querySelector('svg.borde-mantel')).toBeInTheDocument();
		}
	);

	it('no dibuja el borde de mantel en /recetas/nueva', () => {
		navegar('/recetas/nueva');
		render(Layout, { children });

		expect(document.querySelector('svg.borde-mantel')).toBeNull();
	});

	it('deja el borde por encima del título a 320 píxeles y con letra al 200 por ciento', async () => {
		await page.viewport(320, 896);
		const contenido = createRawSnippet(() => ({
			render: () => '<h1 tabindex="-1">Inicio</h1><button>Primero</button>',
			setup: () => undefined
		}));
		navegar('/');
		render(Layout, { children: contenido });
		const raiz = document.documentElement;
		const previo = raiz.style.fontSize;
		try {
			for (const escala of ['16px', '32px']) {
				raiz.style.fontSize = escala;
				await tick();

				const borde = document.querySelector('svg.borde-mantel')!.getBoundingClientRect();
				const titulo = document.querySelector('h1')!.getBoundingClientRect();
				expect(borde.width).toBe(window.innerWidth);
				expect(borde.height).toBe(14);
				expect(borde.bottom).toBeLessThanOrEqual(titulo.top);
			}
		} finally {
			raiz.style.fontSize = previo;
			await page.viewport(414, 896);
		}
	});

	it('abre la música al montar si la página está a la vista, la pausa al ocultarse y la vuelve al verse', async () => {
		Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
		const vista = render(Layout, { children });

		expect(musica.abrir).toHaveBeenCalledOnce();
		expect(musica.pausar).not.toHaveBeenCalled();
		expect(musica.volver).not.toHaveBeenCalled();

		Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
		document.dispatchEvent(new Event('visibilitychange'));
		expect(musica.pausar).toHaveBeenCalledOnce();
		expect(musica.volver).not.toHaveBeenCalled();

		Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
		document.dispatchEvent(new Event('visibilitychange'));
		expect(musica.volver).toHaveBeenCalledOnce();
		expect(musica.abrir).toHaveBeenCalledOnce();

		await vista.unmount();
		Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
		document.dispatchEvent(new Event('visibilitychange'));
		expect(musica.pausar).toHaveBeenCalledOnce();
	});

	it('si la página arranca oculta no abre la música', () => {
		Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });

		render(Layout, { children });

		expect(musica.abrir).not.toHaveBeenCalled();
	});

	it('una transición que el navegador saltea no deja un error sin atender', async () => {
		render(Layout, { children });
		const sinAtender = vi.fn((evento: PromiseRejectionEvent) => evento.preventDefault());
		window.addEventListener('unhandledrejection', sinAtender);
		const iniciar = vi.spyOn(document, 'startViewTransition').mockImplementation(
			() =>
				({
					ready: Promise.reject(new DOMException('Transition was skipped', 'AbortError'))
				}) as unknown as ViewTransition
		);
		const alIr = alNavegar.mock.calls.at(-1)![0] as (navegacion: unknown) => unknown;

		void alIr({
			from: { url: new URL('http://localhost/pedidos') },
			to: { url: new URL('http://localhost/pedidos/p1') },
			type: 'link',
			complete: Promise.resolve()
		});
		await new Promise((listo) => setTimeout(listo, 50));
		window.removeEventListener('unhandledrejection', sinAtender);

		expect(iniciar).toHaveBeenCalledOnce();
		expect(sinAtender).not.toHaveBeenCalled();
		iniciar.mockRestore();
	});

	it('no añade violaciones de accesibilidad en la raíz', async () => {
		navegar('/');
		render(Layout, { children });

		expect(
			(await axe.run(document.body, { rules: { region: { enabled: false } } })).violations
		).toEqual([]);
	});
});
