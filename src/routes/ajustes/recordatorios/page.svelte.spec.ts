import '../../../app.css';
import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible, obtenerAvisoVisible } from '$lib/a11y/avisar.svelte';
import AvisoVisible from '$lib/componentes/AvisoVisible.svelte';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import { sonido } from '$lib/sonido/sonido';

type Resultado = 'programado' | 'sinPermiso' | 'noDisponible' | 'fallo';

const dobles = vi.hoisted(() => ({
	esNativo: () => true,
	pedirPermisoDeAvisos: vi.fn(async () => true),
	sincronizarRecordatorios: vi.fn(async () => undefined),
	probarAviso: vi.fn(async (): Promise<Resultado> => 'programado'),
	fallosDeGuardado: { restantes: 0 }
}));

vi.mock('$lib/recordatorios/recordatorios', () => dobles);

vi.mock('$lib/datos/consultas', async (importOriginal) => {
	const real = await importOriginal<typeof import('$lib/datos/consultas')>();
	return {
		...real,
		guardarAjustes: async (...args: Parameters<typeof real.guardarAjustes>) => {
			if (dobles.fallosDeGuardado.restantes > 0) {
				dobles.fallosDeGuardado.restantes -= 1;
				throw new Error('fallo de guardado');
			}
			return real.guardarAjustes(...args);
		}
	};
});

import Pagina from './+page.svelte';

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: Awaited<ReturnType<typeof render>>[] = [];

async function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
	vistas.push(await render(AvisoVisible));
	return page.getByRole('button', { name: M.recordatorios.botonProbar });
}

beforeEach(async () => {
	localStorage.clear();
	limpiarAvisoVisible();
	dobles.fallosDeGuardado.restantes = 0;
	vi.clearAllMocks();
	dobles.probarAviso.mockResolvedValue('programado');
	await db.open();
	await db.ajustes.put({
		id: 1,
		moneda: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 },
		recargoPorciento: 50,
		sonidos: true,
		recordatorios: { entregas: false, cobros: false, respaldo: false }
	});
});

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	limpiarAvisoVisible();
	vi.restoreAllMocks();
});

describe('pantalla de recordatorios', () => {
	it('coloca Probar aviso después de los tres interruptores, sin disabled y con 44 píxeles', async () => {
		const boton = await montar();
		await expect.element(boton).toBeInTheDocument();

		const interruptores = page.getByRole('switch').elements();
		expect(interruptores).toHaveLength(3);
		expect(
			interruptores[2].compareDocumentPosition(boton.element()) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		const rect = boton.element().getBoundingClientRect();
		expect(rect.width).toBeGreaterThanOrEqual(44);
		expect(rect.height).toBeGreaterThanOrEqual(44);
		expect(boton.element().hasAttribute('disabled')).toBe(false);
	});

	it('con programado deja visible el aviso y mantiene el foco en el botón', async () => {
		const boton = await montar();
		await boton.click();

		await expect
			.element(page.getByText('El aviso de prueba llega en 3 segundos.', { exact: true }))
			.toBeInTheDocument();
		expect(dobles.probarAviso).toHaveBeenCalledOnce();
		expect(document.activeElement).toBe(boton.element());
	});

	it('con fallo deja visible el aviso de error y reproduce error', async () => {
		const reproducir = vi.spyOn(sonido, 'reproducir').mockImplementation(() => undefined);
		dobles.probarAviso.mockResolvedValue('fallo');
		const boton = await montar();
		await boton.click();

		await expect
			.element(page.getByText('No se pudo programar el aviso de prueba.', { exact: true }))
			.toBeInTheDocument();
		expect(reproducir).toHaveBeenCalledWith('error');
	});

	it('con sinPermiso avisa el error de permiso', async () => {
		dobles.probarAviso.mockResolvedValue('sinPermiso');
		const boton = await montar();
		await boton.click();

		await expect.element(page.getByText(M.recordatorios.sinPermiso)).toBeInTheDocument();
	});

	it('con noDisponible avisa que solo funciona en la aplicación instalada', async () => {
		dobles.probarAviso.mockResolvedValue('noDisponible');
		const boton = await montar();
		await boton.click();

		await expect.element(page.getByText(M.recordatorios.noDisponible)).toBeInTheDocument();
	});

	it('mientras espera ignora otra pulsación sin deshabilitar el botón', async () => {
		let resolver!: (resultado: Resultado) => void;
		dobles.probarAviso.mockImplementationOnce(
			() => new Promise<Resultado>((resuelto) => (resolver = resuelto))
		);
		const boton = await montar();
		await boton.click();
		await boton.click();

		expect(dobles.probarAviso).toHaveBeenCalledOnce();
		expect(boton.element().hasAttribute('disabled')).toBe(false);
		resolver('programado');
		await expect
			.element(page.getByText('El aviso de prueba llega en 3 segundos.', { exact: true }))
			.toBeInTheDocument();
	});

	it('no tiene violaciones de accesibilidad', async () => {
		const boton = await montar();
		await boton.click();
		await expect
			.element(page.getByText('El aviso de prueba llega en 3 segundos.', { exact: true }))
			.toBeInTheDocument();
		await Promise.all(document.getAnimations().map((a) => a.finished));

		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('al elegir hora, días, día y sonido del teléfono guarda, avisa y reprograma', async () => {
		await montar();
		await page.getByRole('switch', { name: M.recordatorios.entregasTitulo, exact: true }).click();
		await expect
			.element(page.getByLabelText(M.recordatorios.horaEntregasEtiqueta, { exact: true }))
			.toBeInTheDocument();
		await page.getByRole('switch', { name: M.recordatorios.cobrosTitulo, exact: true }).click();
		await expect
			.element(page.getByLabelText(M.recordatorios.diaCobrosLeyenda, { exact: true }))
			.toBeInTheDocument();

		const horaEntregas = page
			.getByLabelText(M.recordatorios.horaEntregasEtiqueta, { exact: true })
			.element() as HTMLInputElement;
		horaEntregas.value = '08:30';
		horaEntregas.dispatchEvent(new Event('change', { bubbles: true }));
		await page.getByRole('radio', { name: M.recordatorios.antesEtiqueta, exact: true }).click();
		const diaCobros = page
			.getByLabelText(M.recordatorios.diaCobrosLeyenda, { exact: true })
			.element() as HTMLSelectElement;
		diaCobros.value = '5';
		diaCobros.dispatchEvent(new Event('change', { bubbles: true }));
		await page
			.getByRole('radio', { name: M.recordatorios.sonido.telefonoEtiqueta, exact: true })
			.click();

		await esperar(async () => {
			const guardados = (await db.ajustes.get(1))?.recordatorios;
			expect(guardados).toMatchObject({
				horaEntregas: '08:30',
				diasEntregas: 'antes',
				diaCobros: 5,
				sonido: 'telefono'
			});
		});
		expect(obtenerAvisoVisible()?.mensaje).toBe(M.ajustes.cambiosGuardados);
		expect(dobles.sincronizarRecordatorios).toHaveBeenCalled();
		const boton = page.getByRole('button', { name: M.recordatorios.botonProbar });
		const ultimoGrupo = [...document.querySelectorAll('fieldset')].pop() as HTMLElement;
		expect(
			ultimoGrupo.compareDocumentPosition(boton.element()) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
	});

	it('al guardar un cambio suena ajuste al terminar', async () => {
		const reproducir = vi.spyOn(sonido, 'reproducir').mockImplementation(() => undefined);
		await montar();

		await page.getByRole('switch', { name: M.recordatorios.entregasTitulo, exact: true }).click();
		await esperar(async () => {
			expect((await db.ajustes.get(1))?.recordatorios?.entregas).toBe(true);
			expect(reproducir).toHaveBeenCalledExactlyOnceWith('ajuste');
		});
	});

	it('al elegir un maullido suena su muestra y no hay aviso hablado ni ajuste encima', async () => {
		const escuchar = vi.spyOn(sonido, 'escuchar').mockImplementation(() => undefined);
		await montar();
		await page.getByRole('switch', { name: M.recordatorios.respaldoTitulo, exact: true }).click();
		await esperar(async () => {
			expect((await db.ajustes.get(1))?.recordatorios?.respaldo).toBe(true);
		});
		limpiarAvisoVisible();
		const reproducir = vi.spyOn(sonido, 'reproducir').mockImplementation(() => undefined);

		await page
			.getByRole('radio', { name: M.recordatorios.sonido.largoEtiqueta, exact: true })
			.click();

		await esperar(async () => {
			expect((await db.ajustes.get(1))?.recordatorios?.sonido).toBe('largo');
		});
		expect(escuchar).toHaveBeenCalledExactlyOnceWith('/sonidos/miga-maullido-2.mp3');
		expect(reproducir).not.toHaveBeenCalled();
		expect(obtenerAvisoVisible()).toBeNull();
		expect(dobles.sincronizarRecordatorios).toHaveBeenCalled();
	});

	it('si falta el permiso no suena ajuste', async () => {
		const reproducir = vi.spyOn(sonido, 'reproducir').mockImplementation(() => undefined);
		dobles.pedirPermisoDeAvisos.mockResolvedValueOnce(false);
		await montar();

		await page.getByRole('switch', { name: M.recordatorios.entregasTitulo, exact: true }).click();
		await esperar(() => expect(obtenerAvisoVisible()?.tipo).toBe('error'));

		expect(reproducir).not.toHaveBeenCalled();
	});

	it('encender o apagar un interruptor no avisa en la app instalada', async () => {
		await montar();
		const entregas = page.getByRole('switch', {
			name: M.recordatorios.entregasTitulo,
			exact: true
		});
		await entregas.click();
		await esperar(async () => {
			expect((await db.ajustes.get(1))?.recordatorios?.entregas).toBe(true);
		});
		expect(obtenerAvisoVisible()).toBeNull();

		await entregas.click();
		await esperar(async () => {
			expect((await db.ajustes.get(1))?.recordatorios?.entregas).toBe(false);
		});
		expect(obtenerAvisoVisible()).toBeNull();
	});

	it('si el primer guardado falla avisa con error y el siguiente queda guardado', async () => {
		const reproducir = vi.spyOn(sonido, 'reproducir').mockImplementation(() => undefined);
		dobles.fallosDeGuardado.restantes = 1;
		await montar();

		await page.getByRole('switch', { name: M.recordatorios.entregasTitulo, exact: true }).click();
		await esperar(() => expect(obtenerAvisoVisible()?.tipo).toBe('error'));
		expect(obtenerAvisoVisible()?.mensaje).toBe(M.recordatorios.errorGuardar);
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('error');

		await page.getByRole('switch', { name: M.recordatorios.respaldoTitulo, exact: true }).click();
		await esperar(async () => {
			expect((await db.ajustes.get(1))?.recordatorios).toMatchObject({
				entregas: false,
				respaldo: true
			});
		});
	});
});
