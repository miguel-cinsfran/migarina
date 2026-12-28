import '../../app.css';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { obtenerAvisoVisible, resetearAvisoVisible } from '$lib/a11y/avisar.svelte';
import { M } from '$lib/mensajes/ui';
import { AJUSTES } from '$lib/preferencias/ajustes';
import { esperar } from '$lib/pruebas/esperar';
import { sonido } from '$lib/sonido/sonido';
import { crearActualizaciones } from '$lib/actualizacion/actualizaciones.svelte';
import type { Publicada } from '$lib/actualizacion/publicada';
import VersionNueva from './VersionNueva.svelte';

const HUELLA = 'a'.repeat(64);
const PUBLICADA: Publicada = {
	version: '0.9.0',
	novedades: ['Una mejora', 'Otra mejora'],
	url: 'https://github.com/miguel-cinsfran/migarina-descargas/releases/download/v0.9.0/migarina.apk',
	sha256: HUELLA,
	tamano: 4900000
};

type DatosEvento = { porcentaje?: number; estado?: 'porConfirmar' | 'cancelada' | 'fallo' };
type Escucha = (datos: DatosEvento) => void;

const dobles = vi.hoisted(() => ({
	anunciarConFocoQuieto: vi.fn(),
	anunciarAssertive: vi.fn()
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarConFocoQuieto: dobles.anunciarConFocoQuieto,
	anunciarAssertive: dobles.anunciarAssertive,
	hayAvisoEnEspera: () => false
}));

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];

const solturas: (() => void)[] = [];

async function crearMotor(lista = false) {
	let estadoPlugin = {
		puedeInstalar: true,
		puedeSola: true,
		redMedida: false,
		descargada: lista ? HUELLA : ''
	};
	const escuchas = new Map<string, Escucha[]>();
	const plugin = {
		estado: vi.fn(async () => ({ ...estadoPlugin })),
		descargar: vi.fn(async () => undefined),
		cancelar: vi.fn(async () => undefined),
		instalar: vi.fn(async () => undefined),
		abrirPermiso: vi.fn(async () => ({ puedeInstalar: estadoPlugin.puedeInstalar })),
		addListener: vi.fn(async (evento: string, escucha: Escucha) => {
			const listaEscuchas = escuchas.get(evento) ?? [];
			listaEscuchas.push(escucha);
			escuchas.set(evento, listaEscuchas);
			return { remove: vi.fn(async () => undefined) };
		})
	};
	const motor = crearActualizaciones({
		plugin,
		traer: vi.fn(async () => ({ tipo: 'ninguna' as const })),
		avisarVersion: vi.fn(async () => true),
		instalada: '0.8.0',
		ahora: () => 1000,
		nativo: () => true
	});
	const soltar = motor.escuchar();
	solturas.push(soltar);
	await new Promise((resolver) => setTimeout(resolver, 0));
	return {
		motor,
		plugin,
		fijarEstado: (cambio: Partial<typeof estadoPlugin>) => {
			estadoPlugin = { ...estadoPlugin, ...cambio };
		},
		disparar: (evento: string, datos: DatosEvento) => {
			for (const escucha of escuchas.get(evento) ?? []) escucha(datos);
		}
	};
}

function montar(motor: ReturnType<typeof crearActualizaciones>) {
	const vista = render(VersionNueva, { motor });
	vistas.push(vista);
	return vista;
}

beforeEach(() => {
	localStorage.clear();
	localStorage.setItem('actualizaciones-nueva', JSON.stringify(PUBLICADA));
	resetearAvisoVisible();
	dobles.anunciarConFocoQuieto.mockClear();
	dobles.anunciarAssertive.mockClear();
});

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	for (const soltar of solturas.splice(0)) soltar();
	vi.restoreAllMocks();
	localStorage.clear();
});

describe('VersionNueva', () => {
	it('separa cada novedad de la siguiente', async () => {
		const caso = await crearMotor();
		montar(caso.motor);

		await expect.element(page.getByText('Otra mejora')).toBeInTheDocument();
		const [primera, segunda] = [...document.querySelectorAll('ul li')].map((nodo) =>
			nodo.getBoundingClientRect()
		);
		expect(segunda.top - primera.bottom).toBeGreaterThanOrEqual(8);
	});

	it('muestra novedades, tamaño con punto decimal y cambia a lista y al botón Instalar', async () => {
		const caso = await crearMotor();
		await caso.motor.refrescar();
		montar(caso.motor);

		const titulo = page.getByRole('heading', {
			level: 2,
			name: M.actualizaciones.disponible('0.9.0')
		});
		await expect.element(titulo).toBeInTheDocument();
		expect(titulo.element().getAttribute('tabindex')).toBe('-1');
		expect([...document.querySelectorAll('ul li')].map((nodo) => nodo.textContent)).toEqual([
			'Una mejora',
			'Otra mejora'
		]);
		await expect.element(page.getByText(M.actualizaciones.tamano('4.9'))).toBeInTheDocument();
		await expect.element(page.getByText(M.actualizaciones.seCierra)).toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: M.actualizaciones.botonDescargar }))
			.toBeEnabled();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);

		caso.fijarEstado({ descargada: HUELLA });
		await caso.motor.refrescar();

		await expect.element(page.getByText(M.actualizaciones.lista)).toBeInTheDocument();
		expect(document.body.textContent).not.toContain(M.actualizaciones.tamano('4.9'));
		await expect
			.element(page.getByRole('button', { name: M.actualizaciones.botonInstalar }))
			.toBeEnabled();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('al descargar enfoca Cancelar, no anuncia el avance y anuncia la instalación una vez', async () => {
		const caso = await crearMotor();
		await caso.motor.refrescar();
		let soltarDescarga!: () => void;
		caso.plugin.descargar.mockImplementationOnce(
			() => new Promise<undefined>((resolver) => (soltarDescarga = () => resolver(undefined)))
		);
		montar(caso.motor);

		await page.getByRole('button', { name: M.actualizaciones.botonDescargar }).click();

		expect(dobles.anunciarConFocoQuieto).toHaveBeenCalledExactlyOnceWith(
			M.actualizaciones.descargando
		);
		const cancelar = page.getByRole('button', { name: M.actualizaciones.botonCancelar });
		await esperar(() => expect(document.activeElement).toBe(cancelar.element()));
		await expect.element(cancelar).toBeEnabled();
		const barra = document.querySelector('progress') as HTMLProgressElement;
		expect(barra.getAttribute('aria-label')).toBe(M.actualizaciones.progreso);
		expect(barra.max).toBe(100);
		expect(barra.closest('[aria-live], [role="status"]')).toBeNull();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);

		caso.disparar('progreso', { porcentaje: 42 });
		caso.disparar('progreso', { porcentaje: 75 });
		await esperar(() => expect(barra.value).toBe(75));
		expect(dobles.anunciarConFocoQuieto).toHaveBeenCalledTimes(1);

		soltarDescarga();
		await esperar(() => expect(dobles.anunciarConFocoQuieto).toHaveBeenCalledTimes(2));
		expect(dobles.anunciarConFocoQuieto).toHaveBeenLastCalledWith(M.actualizaciones.instalando);
		await expect.element(page.getByText(M.actualizaciones.instalando)).toBeInTheDocument();
		expect(document.querySelectorAll('button')).toHaveLength(0);
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('cancelar avisa sin error ni sonido de error y devuelve el foco al botón principal', async () => {
		const caso = await crearMotor();
		await caso.motor.refrescar();
		const reproducir = vi.spyOn(sonido, 'reproducir');
		caso.plugin.descargar.mockImplementationOnce(() => new Promise<undefined>(() => undefined));
		caso.plugin.cancelar.mockImplementationOnce(async () => {
			caso.disparar('instalacion', { estado: 'cancelada' });
		});
		montar(caso.motor);

		await page.getByRole('button', { name: M.actualizaciones.botonDescargar }).click();
		await esperar(() =>
			expect(document.activeElement).toBe(
				page.getByRole('button', { name: M.actualizaciones.botonCancelar }).element()
			)
		);
		await page.getByRole('button', { name: M.actualizaciones.botonCancelar }).click();

		await esperar(() =>
			expect(document.activeElement).toBe(
				page.getByRole('button', { name: M.actualizaciones.botonDescargar }).element()
			)
		);
		expect(obtenerAvisoVisible()?.mensaje).toBe(M.actualizaciones.fallos.cancelada);
		expect(obtenerAvisoVisible()?.tipo).toBe('exito');
		expect(dobles.anunciarAssertive).not.toHaveBeenCalled();
		expect(reproducir).not.toHaveBeenCalledWith('error');
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('un fallo de descarga avisa con error y sonido y devuelve el foco al botón principal', async () => {
		const caso = await crearMotor();
		await caso.motor.refrescar();
		const reproducir = vi.spyOn(sonido, 'reproducir');
		caso.plugin.descargar.mockRejectedValueOnce(Object.assign(new Error('RED'), { code: 'RED' }));
		montar(caso.motor);

		await page.getByRole('button', { name: M.actualizaciones.botonDescargar }).click();

		await esperar(() =>
			expect(obtenerAvisoVisible()?.mensaje).toBe(M.actualizaciones.fallos.descarga)
		);
		expect(obtenerAvisoVisible()?.tipo).toBe('error');
		expect(dobles.anunciarAssertive).toHaveBeenCalledExactlyOnceWith(
			M.actualizaciones.fallos.descarga
		);
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('error');
		await esperar(() =>
			expect(document.activeElement).toBe(
				page.getByRole('button', { name: M.actualizaciones.botonDescargar }).element()
			)
		);
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it.each([
		['HUELLA', M.actualizaciones.fallos.huella],
		['ESPACIO', M.actualizaciones.fallos.espacio]
	])('avisa el fallo %s con error, sonido y foco al botón principal', async (codigo, mensaje) => {
		const caso = await crearMotor();
		await caso.motor.refrescar();
		const reproducir = vi.spyOn(sonido, 'reproducir');
		caso.plugin.descargar.mockRejectedValueOnce(Object.assign(new Error(codigo), { code: codigo }));
		montar(caso.motor);

		await page.getByRole('button', { name: M.actualizaciones.botonDescargar }).click();

		await esperar(() => expect(obtenerAvisoVisible()?.mensaje).toBe(mensaje));
		expect(obtenerAvisoVisible()?.tipo).toBe('error');
		expect(dobles.anunciarAssertive).toHaveBeenCalledExactlyOnceWith(mensaje);
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('error');
		await esperar(() =>
			expect(document.activeElement).toBe(
				page.getByRole('button', { name: M.actualizaciones.botonDescargar }).element()
			)
		);
	});

	it('un fallo que llega durante la instalación también se avisa y devuelve el foco', async () => {
		const caso = await crearMotor(true);
		await caso.motor.refrescar();
		const reproducir = vi.spyOn(sonido, 'reproducir');
		caso.plugin.instalar.mockImplementationOnce(async () => {
			caso.disparar('instalacion', { estado: 'fallo' });
		});
		montar(caso.motor);

		await page.getByRole('button', { name: M.actualizaciones.botonInstalar }).click();

		await esperar(() =>
			expect(obtenerAvisoVisible()?.mensaje).toBe(M.actualizaciones.fallos.instalacion)
		);
		expect(obtenerAvisoVisible()?.tipo).toBe('error');
		expect(dobles.anunciarAssertive).toHaveBeenCalledExactlyOnceWith(
			M.actualizaciones.fallos.instalacion
		);
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('error');
		await esperar(() =>
			expect(document.activeElement).toBe(
				page.getByRole('button', { name: M.actualizaciones.botonInstalar }).element()
			)
		);
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('no muestra el bloque de permiso antes de instalar aunque el modo sea instalar y falte el permiso', async () => {
		AJUSTES.actualizaciones.modo.guardar('instalar');
		const caso = await crearMotor();
		caso.fijarEstado({ puedeInstalar: false });
		await caso.motor.refrescar();
		montar(caso.motor);

		expect(document.querySelector('h3')).toBeNull();
		await expect
			.element(page.getByRole('button', { name: M.actualizaciones.botonDescargar }))
			.toBeEnabled();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('si instalar devuelve sinPermiso enfoca el h3 y al dar el permiso sigue instalando', async () => {
		const caso = await crearMotor(true);
		caso.fijarEstado({ puedeInstalar: false });
		await caso.motor.refrescar();
		montar(caso.motor);

		await page.getByRole('button', { name: M.actualizaciones.botonInstalar }).click();

		const titulo = page.getByRole('heading', {
			level: 3,
			name: M.actualizaciones.permisoTitulo
		});
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
		expect(caso.plugin.instalar).not.toHaveBeenCalled();

		caso.fijarEstado({ puedeInstalar: true });
		caso.plugin.abrirPermiso.mockResolvedValueOnce({ puedeInstalar: true });
		await page.getByRole('button', { name: M.actualizaciones.botonPermiso }).click();

		await esperar(() => expect(document.querySelector('h3')).toBeNull());
		await esperar(() => expect(caso.plugin.instalar).toHaveBeenCalledTimes(1));
		await esperar(() =>
			expect(dobles.anunciarConFocoQuieto).toHaveBeenCalledWith(M.actualizaciones.instalando)
		);
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('un fallo que llega después de porConfirmar se avisa una vez y dos intentos iguales se avisan dos veces', async () => {
		const caso = await crearMotor(true);
		await caso.motor.refrescar();
		const reproducir = vi.spyOn(sonido, 'reproducir');
		caso.plugin.instalar.mockImplementation(async () => {
			caso.disparar('instalacion', { estado: 'porConfirmar' });
		});
		montar(caso.motor);

		await page.getByRole('button', { name: M.actualizaciones.botonInstalar }).click();
		await esperar(() => expect(caso.motor.fase).toBe('quieta'));

		caso.disparar('instalacion', { estado: 'cancelada' });
		await esperar(() =>
			expect(obtenerAvisoVisible()?.mensaje).toBe(M.actualizaciones.fallos.cancelada)
		);
		expect(dobles.anunciarConFocoQuieto).toHaveBeenCalledExactlyOnceWith(
			M.actualizaciones.fallos.cancelada
		);
		expect(dobles.anunciarAssertive).not.toHaveBeenCalled();
		expect(reproducir).not.toHaveBeenCalledWith('error');
		await esperar(() =>
			expect(document.activeElement).toBe(
				page.getByRole('button', { name: M.actualizaciones.botonInstalar }).element()
			)
		);
		caso.disparar('instalacion', { estado: 'cancelada' });
		expect(dobles.anunciarConFocoQuieto).toHaveBeenCalledTimes(1);

		await page.getByRole('button', { name: M.actualizaciones.botonInstalar }).click();
		caso.disparar('instalacion', { estado: 'cancelada' });
		await esperar(() => expect(dobles.anunciarConFocoQuieto).toHaveBeenCalledTimes(2));
		expect(dobles.anunciarConFocoQuieto).toHaveBeenLastCalledWith(
			M.actualizaciones.fallos.cancelada
		);
		expect(obtenerAvisoVisible()?.mensaje).toBe(M.actualizaciones.fallos.cancelada);
		expect(dobles.anunciarAssertive).not.toHaveBeenCalled();
		expect(reproducir).not.toHaveBeenCalledWith('error');
		await esperar(() =>
			expect(document.activeElement).toBe(
				page.getByRole('button', { name: M.actualizaciones.botonInstalar }).element()
			)
		);

		await page.getByRole('button', { name: M.actualizaciones.botonInstalar }).click();
		caso.disparar('instalacion', { estado: 'fallo' });
		await esperar(() =>
			expect(obtenerAvisoVisible()?.mensaje).toBe(M.actualizaciones.fallos.instalacion)
		);
		expect(dobles.anunciarAssertive).toHaveBeenCalledExactlyOnceWith(
			M.actualizaciones.fallos.instalacion
		);
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('error');
		await esperar(() =>
			expect(document.activeElement).toBe(
				page.getByRole('button', { name: M.actualizaciones.botonInstalar }).element()
			)
		);
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('un fallo de la instalación sola o previo a abrir la pantalla no se avisa', async () => {
		const caso = await crearMotor(true);
		await caso.motor.refrescar();
		caso.disparar('instalacion', { estado: 'fallo' });
		montar(caso.motor);
		expect(obtenerAvisoVisible()).toBeNull();

		caso.disparar('instalacion', { estado: 'cancelada' });
		await new Promise((resolver) => setTimeout(resolver, 0));
		expect(dobles.anunciarConFocoQuieto).not.toHaveBeenCalled();
		expect(dobles.anunciarAssertive).not.toHaveBeenCalled();
	});
});
