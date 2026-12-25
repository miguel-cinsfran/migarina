import '../../../app.css';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { actualizaciones } from '$lib/actualizacion/actualizaciones.svelte';
import type { Publicada } from '$lib/actualizacion/publicada';
import { obtenerAvisoVisible, resetearAvisoVisible } from '$lib/a11y/avisar.svelte';
import { fechaLarga } from '$lib/interfaz/fechas';
import { M } from '$lib/mensajes/ui';
import { AJUSTES } from '$lib/preferencias/ajustes';
import { esperar } from '$lib/pruebas/esperar';
import { sonido } from '$lib/sonido/sonido';
import { VERSION } from '$lib/version';
import Pagina from './+page.svelte';

const HUELLA = 'a'.repeat(64);
const PUBLICADA: Publicada = {
	version: '0.9.0',
	novedades: ['Una mejora'],
	url: 'https://github.com/miguel-cinsfran/migarina-descargas/releases/download/v0.9.0/migarina.apk',
	sha256: HUELLA,
	tamano: 4900000
};

type Traida = { tipo: 'ninguna' } | { tipo: 'fallo' } | { tipo: 'publicada'; publicada: Publicada };

const escuchas = vi.hoisted(
	() => new Map<string, ((datos: { estado?: string; porcentaje?: number }) => void)[]>()
);

const dobles = vi.hoisted(() => ({
	esNativo: vi.fn(() => true),
	pedirPermisoDeAvisos: vi.fn(async () => true),
	anunciarConFocoQuieto: vi.fn(),
	anunciarAssertive: vi.fn(),
	traer: vi.fn(async (): Promise<unknown> => ({ tipo: 'ninguna' })),
	plugin: {
		estado: vi.fn(async () => ({
			puedeInstalar: true,
			puedeSola: true,
			redMedida: false,
			descargada: ''
		})),
		descargar: vi.fn(async () => undefined),
		cancelar: vi.fn(async () => undefined),
		instalar: vi.fn(async () => undefined),
		abrirPermiso: vi.fn(async () => ({ puedeInstalar: true })),
		addListener: vi.fn(async (evento: string, escucha: (datos: never) => void) => {
			const lista = escuchas.get(evento) ?? [];
			lista.push(escucha as (datos: { estado?: string; porcentaje?: number }) => void);
			escuchas.set(evento, lista);
			return { remove: vi.fn(async () => undefined) };
		})
	}
}));

vi.mock('$lib/recordatorios/recordatorios', () => ({
	esNativo: dobles.esNativo,
	pedirPermisoDeAvisos: dobles.pedirPermisoDeAvisos
}));
vi.mock('$lib/actualizacion/actualizador', () => ({ actualizador: dobles.plugin }));
vi.mock('$lib/actualizacion/publicada', async (importOriginal) => ({
	...(await importOriginal<typeof import('$lib/actualizacion/publicada')>()),
	traerPublicada: dobles.traer
}));
vi.mock('$lib/a11y/live-region', () => ({
	anunciarConFocoQuieto: dobles.anunciarConFocoQuieto,
	anunciarAssertive: dobles.anunciarAssertive,
	hayAvisoEnEspera: () => false
}));

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];

function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
	return vista;
}

async function conNueva(traida: Traida = { tipo: 'publicada', publicada: PUBLICADA }) {
	dobles.traer.mockResolvedValueOnce(traida);
	expect(await actualizaciones.buscar()).toBe('nueva');
}

function disparar(evento: string, datos: { estado?: string; porcentaje?: number }) {
	for (const escucha of escuchas.get(evento) ?? []) escucha(datos);
}

beforeEach(() => {
	localStorage.clear();
	escuchas.clear();
	resetearAvisoVisible();
	dobles.esNativo.mockReturnValue(true);
	dobles.plugin.estado.mockResolvedValue({
		puedeInstalar: true,
		puedeSola: true,
		redMedida: false,
		descargada: ''
	});
	dobles.plugin.abrirPermiso.mockResolvedValue({ puedeInstalar: true });
	dobles.pedirPermisoDeAvisos.mockResolvedValue(true);
	dobles.anunciarConFocoQuieto.mockClear();
	dobles.anunciarAssertive.mockClear();
	dobles.traer.mockReset();
	dobles.traer.mockResolvedValue({ tipo: 'ninguna' });
});

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	vi.restoreAllMocks();
});

describe('pantalla de actualizaciones', () => {
	it('fuera del teléfono solo muestra Volver, el título, la versión instalada y noDisponible', async () => {
		dobles.esNativo.mockReturnValue(false);
		montar();

		await expect
			.element(page.getByRole('button', { name: M.comun.volverA(M.barra.nombres.ajustes) }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('heading', { level: 1, name: M.actualizaciones.titulo }))
			.toBeInTheDocument();
		await expect.element(page.getByText(M.actualizaciones.instalada(VERSION))).toBeInTheDocument();
		await expect.element(page.getByText(M.actualizaciones.noDisponible)).toBeInTheDocument();
		expect(page.getByRole('button', { name: M.actualizaciones.botonBuscar }).query()).toBeNull();
		expect(document.querySelector('fieldset')).toBeNull();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('en el teléfono refresca al montar y muestra el orden pedido con última búsqueda y versión nueva', async () => {
		await conNueva();
		const ultima = actualizaciones.ultimaBusqueda as number;
		montar();

		await esperar(() => expect(dobles.plugin.estado).toHaveBeenCalled());
		const orden = [...document.querySelectorAll('.pantalla > *')].map((nodo) => ({
			etiqueta: nodo.tagName.toLowerCase(),
			texto: nodo.textContent?.trim() ?? ''
		}));
		expect(orden.map((entrada) => entrada.etiqueta)).toEqual([
			'button',
			'h1',
			'p',
			'p',
			'section',
			'button',
			'fieldset'
		]);
		expect(orden[2].texto).toBe(M.actualizaciones.instalada(VERSION));
		expect(orden[3].texto).toBe(M.actualizaciones.ultimaBusqueda(fechaLarga(ultima)));
		expect(orden[4].texto).toContain(M.actualizaciones.disponible('0.9.0'));
		expect(orden[5].texto).toBe(M.actualizaciones.botonBuscar);
		expect(document.querySelectorAll('.pantalla > *')[5].className).toContain('boton-secundario');
		expect(document.querySelector('legend')?.textContent).toBe(M.actualizaciones.modo.leyenda);
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);

		dobles.traer.mockResolvedValueOnce({ tipo: 'ninguna' });
		expect(await actualizaciones.buscar()).toBe('alDia');
		await esperar(() =>
			expect(
				page.getByRole('button', { name: M.actualizaciones.botonBuscar }).element().className
			).toContain('boton-principal')
		);
	});

	it('Buscar ahora anuncia buscando y al terminar alDia, el fallo o lleva el foco al h2', async () => {
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar();

		dobles.traer.mockResolvedValueOnce({ tipo: 'ninguna' });
		await page.getByRole('button', { name: M.actualizaciones.botonBuscar }).click();
		await esperar(() =>
			expect(dobles.anunciarConFocoQuieto).toHaveBeenCalledWith(M.actualizaciones.buscando)
		);
		expect(dobles.anunciarConFocoQuieto).toHaveBeenCalledWith(M.actualizaciones.alDia);
		expect(obtenerAvisoVisible()?.mensaje).toBe(M.actualizaciones.alDia);

		dobles.traer.mockResolvedValueOnce({ tipo: 'fallo' });
		await page.getByRole('button', { name: M.actualizaciones.botonBuscar }).click();
		await esperar(() =>
			expect(obtenerAvisoVisible()?.mensaje).toBe(M.actualizaciones.fallos.busqueda)
		);
		expect(obtenerAvisoVisible()?.tipo).toBe('error');
		expect(dobles.anunciarAssertive).toHaveBeenCalledExactlyOnceWith(
			M.actualizaciones.fallos.busqueda
		);
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('error');

		dobles.anunciarConFocoQuieto.mockClear();
		dobles.traer.mockResolvedValueOnce({ tipo: 'publicada', publicada: PUBLICADA });
		await page.getByRole('button', { name: M.actualizaciones.botonBuscar }).click();
		await esperar(() => expect(document.activeElement?.tagName).toBe('H2'));
		expect(document.activeElement?.textContent).toBe(M.actualizaciones.disponible('0.9.0'));
		expect(dobles.anunciarConFocoQuieto).toHaveBeenCalledExactlyOnceWith(
			M.actualizaciones.buscando
		);
	});

	it('elegir modo guarda, suena ajuste y avisa; instalar muestra soloWifi y llama a alMostrarse', async () => {
		const reproducir = vi.spyOn(sonido, 'reproducir');
		const alMostrarse = vi.spyOn(actualizaciones, 'alMostrarse').mockResolvedValue(undefined);
		montar();

		await page
			.getByRole('radio', { name: M.actualizaciones.modo.nuncaEtiqueta, exact: true })
			.click();
		expect(AJUSTES.actualizaciones.modo.leer()).toBe('nunca');
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('ajuste');
		expect(obtenerAvisoVisible()?.mensaje).toBe(
			M.actualizaciones.modoElegido(M.actualizaciones.modo.nuncaEtiqueta)
		);
		expect(document.querySelector('[role="switch"]')).toBeNull();

		await page
			.getByRole('radio', { name: M.actualizaciones.modo.instalarEtiqueta, exact: true })
			.click();
		expect(AJUSTES.actualizaciones.modo.leer()).toBe('instalar');
		expect(obtenerAvisoVisible()?.mensaje).toBe(
			M.actualizaciones.modoElegido(M.actualizaciones.modo.instalarEtiqueta)
		);
		expect(alMostrarse).toHaveBeenCalledOnce();
		const wifi = page.getByRole('switch', { name: M.actualizaciones.soloWifi, exact: true });
		await expect.element(wifi).toHaveAttribute('aria-checked', 'true');
		await wifi.click();
		expect(AJUSTES.actualizaciones.soloWifi.leer()).toBe(false);
		expect(reproducir).toHaveBeenCalledWith('ajuste');
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('elegir avisar pide permiso antes y si lo niegan guarda igual y avisa el error', async () => {
		const reproducir = vi.spyOn(sonido, 'reproducir');
		AJUSTES.actualizaciones.modo.guardar('nunca');
		dobles.pedirPermisoDeAvisos.mockResolvedValueOnce(false);
		montar();

		await page
			.getByRole('radio', { name: M.actualizaciones.modo.avisarEtiqueta, exact: true })
			.click();

		expect(dobles.pedirPermisoDeAvisos).toHaveBeenCalledOnce();
		expect(AJUSTES.actualizaciones.modo.leer()).toBe('avisar');
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('ajuste');
		expect(obtenerAvisoVisible()?.mensaje).toBe(M.recordatorios.sinPermiso);
		expect(obtenerAvisoVisible()?.tipo).toBe('error');
	});

	it('con el permiso ya dado no muestra el bloque mientras estado() no responde ni cuando responde', async () => {
		AJUSTES.actualizaciones.modo.guardar('instalar');
		dobles.plugin.estado.mockClear();
		dobles.plugin.estado.mockResolvedValueOnce({
			puedeInstalar: false,
			puedeSola: true,
			redMedida: false,
			descargada: ''
		});
		await actualizaciones.refrescar();
		expect(actualizaciones.puedeInstalar).toBe(false);

		let responderEstado!: () => void;
		dobles.plugin.estado.mockImplementationOnce(
			() =>
				new Promise<{
					puedeInstalar: boolean;
					puedeSola: boolean;
					redMedida: boolean;
					descargada: string;
				}>((resolver) => {
					responderEstado = () =>
						resolver({
							puedeInstalar: true,
							puedeSola: true,
							redMedida: false,
							descargada: ''
						});
				})
		);
		montar();

		expect(dobles.plugin.estado).toHaveBeenCalledTimes(2);
		expect(document.querySelector('h3')).toBeNull();

		responderEstado();
		await esperar(() => expect(actualizaciones.puedeInstalar).toBe(true));
		await new Promise((resolver) => setTimeout(resolver, 0));
		expect(document.querySelector('h3')).toBeNull();
	});

	it('con modo instalar y sin permiso muestra el bloque debajo de las preferencias y al darlo enfoca la opción elegida', async () => {
		AJUSTES.actualizaciones.modo.guardar('instalar');
		dobles.plugin.estado.mockResolvedValue({
			puedeInstalar: false,
			puedeSola: true,
			redMedida: false,
			descargada: ''
		});
		montar();

		const titulo = page.getByRole('heading', {
			level: 3,
			name: M.actualizaciones.permisoTitulo
		});
		await expect.element(titulo).toBeInTheDocument();
		await expect.element(page.getByText(M.actualizaciones.permisoDetalle)).toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: M.actualizaciones.botonPermiso }))
			.toBeInTheDocument();
		const hijos = [...document.querySelectorAll('.pantalla > *')].map((nodo) =>
			nodo.tagName.toLowerCase()
		);
		expect(hijos.indexOf('fieldset')).toBeLessThan(hijos.length - 1);
		expect(hijos[hijos.length - 1]).toBe('div');

		dobles.plugin.estado.mockResolvedValue({
			puedeInstalar: true,
			puedeSola: true,
			redMedida: false,
			descargada: ''
		});
		dobles.plugin.abrirPermiso.mockResolvedValueOnce({ puedeInstalar: true });
		await page.getByRole('button', { name: M.actualizaciones.botonPermiso }).click();

		await esperar(() => expect(document.querySelector('h3')).toBeNull());
		expect(document.activeElement).toBe(document.getElementById('actualizaciones-modo-instalar'));
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('al elegir instalar sin permiso avisa modoElegido y no mueve el foco', async () => {
		const alMostrarse = vi.spyOn(actualizaciones, 'alMostrarse').mockResolvedValue(undefined);
		AJUSTES.actualizaciones.modo.guardar('nunca');
		dobles.plugin.estado.mockResolvedValue({
			puedeInstalar: false,
			puedeSola: true,
			redMedida: false,
			descargada: ''
		});
		montar();

		await page
			.getByRole('radio', { name: M.actualizaciones.modo.instalarEtiqueta, exact: true })
			.click();

		expect(AJUSTES.actualizaciones.modo.leer()).toBe('instalar');
		expect(obtenerAvisoVisible()?.mensaje).toBe(
			M.actualizaciones.modoElegido(M.actualizaciones.modo.instalarEtiqueta)
		);
		expect(obtenerAvisoVisible()?.tipo).toBe('exito');
		expect(document.activeElement).toBe(document.getElementById('actualizaciones-modo-instalar'));
		await expect
			.element(page.getByRole('heading', { level: 3, name: M.actualizaciones.permisoTitulo }))
			.toBeInTheDocument();
		expect(alMostrarse).toHaveBeenCalledOnce();
	});

	it('el bloque de permiso de la página no se ve mientras está el de VersionNueva', async () => {
		AJUSTES.actualizaciones.modo.guardar('instalar');
		dobles.plugin.estado.mockResolvedValue({
			puedeInstalar: false,
			puedeSola: true,
			redMedida: false,
			descargada: ''
		});
		await conNueva();
		montar();

		await expect
			.element(page.getByRole('heading', { level: 3, name: M.actualizaciones.permisoTitulo }))
			.toBeInTheDocument();
		await page.getByRole('button', { name: M.actualizaciones.botonInstalar }).click();

		await esperar(() => expect(document.querySelectorAll('h3')).toHaveLength(1));
		await expect
			.element(page.getByRole('button', { name: M.actualizaciones.botonPermiso }))
			.toBeInTheDocument();
	});

	it('Buscar ahora no se muestra durante la descarga ni la instalación', async () => {
		await conNueva();
		const soltar = actualizaciones.escuchar();
		await new Promise((resolver) => setTimeout(resolver, 0));
		let soltarDescarga!: () => void;
		dobles.plugin.descargar.mockImplementationOnce(
			() => new Promise<undefined>((resolver) => (soltarDescarga = () => resolver(undefined)))
		);
		montar();
		await esperar(() =>
			expect(
				page.getByRole('button', { name: M.actualizaciones.botonBuscar }).query()
			).toBeInTheDocument()
		);

		void actualizaciones.descargar();
		await esperar(() =>
			expect(page.getByRole('button', { name: M.actualizaciones.botonBuscar }).query()).toBeNull()
		);
		soltarDescarga();
		await esperar(() => expect(actualizaciones.fase).toBe('quieta'));
		await esperar(() =>
			expect(
				page.getByRole('button', { name: M.actualizaciones.botonBuscar }).query()
			).toBeInTheDocument()
		);

		dobles.plugin.estado.mockResolvedValue({
			puedeInstalar: true,
			puedeSola: true,
			redMedida: false,
			descargada: HUELLA
		});
		await actualizaciones.refrescar();
		dobles.plugin.instalar.mockImplementationOnce(() => new Promise<undefined>(() => undefined));
		void actualizaciones.instalar();
		await esperar(() =>
			expect(page.getByRole('button', { name: M.actualizaciones.botonBuscar }).query()).toBeNull()
		);

		disparar('instalacion', { estado: 'porConfirmar' });
		await esperar(() =>
			expect(
				page.getByRole('button', { name: M.actualizaciones.botonBuscar }).query()
			).toBeInTheDocument()
		);
		soltar();
	});
});
