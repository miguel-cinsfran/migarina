import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { M } from '$lib/mensajes/ui';
import { guardarTexto, leerTexto } from '$lib/preferencias/guardadas';
import { reproductorDeAudio } from '$lib/sonido/reproductor';
import { sonido } from '$lib/sonido/sonido';

const avisos = vi.hoisted(() => ({
	programarAviso: vi.fn(async (...argumentos: unknown[]) => argumentos.length),
	cancelarAviso: vi.fn(async () => undefined)
}));
vi.mock('./aviso', () => avisos);

import {
	detenerTemporizador,
	fijarRecetaActual,
	iniciarTemporizador,
	limpiarTemporizador,
	recuperar,
	temporizador,
	textoDelTemporizador
} from './temporizador.svelte';

const CLAVE = 'cocina-temporizador';
const reproducir = vi.fn(async () => undefined);
const espiarCargar = () => vi.spyOn(reproductorDeAudio, 'cargar').mockReturnValue({ reproducir });
let region: HTMLDivElement;
let urgente: HTMLDivElement;

function llamadasTemporizador(reproducir: Mock): number {
	return reproducir.mock.calls.filter(([evento]) => evento === 'temporizador').length;
}

beforeEach(() => {
	espiarCargar();
	sonido.habilitar(true);
	region = document.createElement('div');
	region.id = 'live-polite';
	document.body.appendChild(region);
	urgente = document.createElement('div');
	urgente.id = 'live-assertive';
	document.body.appendChild(urgente);
});

afterEach(() => {
	limpiarTemporizador();
	localStorage.removeItem(CLAVE);
	if (vi.isFakeTimers()) {
		vi.clearAllTimers();
		vi.useRealTimers();
	}
	region.remove();
	urgente.remove();
	delete (document as unknown as { visibilityState?: string }).visibilityState;
	fijarRecetaActual('');
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	reproducir.mockClear();
	avisos.programarAviso.mockClear();
	avisos.cancelarAviso.mockClear();
});

describe('temporizador global de cocina', () => {
	it('sigue sin nadie mirando y suena al terminar', () => {
		const reproducir = vi.spyOn(sonido, 'reproducir');
		vi.useFakeTimers();
		Object.defineProperty(document, 'visibilityState', {
			configurable: true,
			value: 'hidden'
		});
		document.dispatchEvent(new Event('visibilitychange'));

		iniciarTemporizador(
			{ recetaId: 'galletas', receta: 'Galletas' },
			{ ms: 900000, texto: '15 minutos' }
		);
		expect(avisos.programarAviso).toHaveBeenCalledTimes(1);
		expect(textoDelTemporizador()).toBe('15 minutos de Galletas.');

		vi.advanceTimersByTime(900050);
		expect(temporizador.estado).toBe('terminado');
		expect(urgente.textContent).toBe(M.cocina.temporizadorTerminado('15 minutos de Galletas.'));
		expect(llamadasTemporizador(reproducir)).toBe(1);
		expect(avisos.cancelarAviso).toHaveBeenCalledTimes(1);

		vi.advanceTimersByTime(4000);
		expect(llamadasTemporizador(reproducir)).toBe(3);
	});

	it('se recupera de lo guardado por la versión anterior, aunque traiga tandas', () => {
		const reproducir = vi.spyOn(sonido, 'reproducir');
		vi.useFakeTimers();
		const fin = Date.now() + 300000;
		guardarTexto(
			CLAVE,
			JSON.stringify({
				recetaId: 'tarta',
				receta: 'Tarta',
				tandas: 3,
				texto: '5 min',
				fin
			})
		);

		recuperar();
		expect(temporizador.estado).toBe('corriendo');
		expect(temporizador.fin).toBe(fin);
		expect(temporizador.resta).toBe(300000);
		expect(textoDelTemporizador()).toBe('5 min de Tarta.');

		vi.advanceTimersByTime(300050);
		expect(urgente.textContent).toBe(M.cocina.temporizadorTerminado('5 min de Tarta.'));
		expect(llamadasTemporizador(reproducir)).toBe(1);
	});

	it('terminado hace un minuto no suena ni anuncia con urgencia', () => {
		const reproducir = vi.spyOn(sonido, 'reproducir');
		vi.useFakeTimers();
		guardarTexto(
			CLAVE,
			JSON.stringify({
				recetaId: 'tarta',
				receta: 'Tarta',
				tandas: 1,
				texto: '5 min',
				fin: Date.now() - 60000
			})
		);

		recuperar();
		vi.advanceTimersByTime(50);
		expect(temporizador.estado).toBe('terminado');
		expect(llamadasTemporizador(reproducir)).toBe(0);
		expect(urgente.textContent).toBe('');
		expect(region.textContent).toBe(M.cocina.temporizadorTerminado('5 min de Tarta.'));
		expect(avisos.cancelarAviso).toHaveBeenCalledTimes(1);

		limpiarTemporizador();
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
		iniciarTemporizador(
			{ recetaId: 'galletas', receta: 'Galletas' },
			{ ms: 900000, texto: '15 minutos' }
		);
		vi.setSystemTime(Date.now() + 960000);
		Object.defineProperty(document, 'visibilityState', {
			configurable: true,
			value: 'visible'
		});
		document.dispatchEvent(new Event('visibilitychange'));
		vi.advanceTimersByTime(50);

		expect(temporizador.estado).toBe('terminado');
		expect(llamadasTemporizador(reproducir)).toBe(0);
		expect(urgente.textContent).toBe('');
	});

	it('detener calla las repeticiones y cancela el aviso', () => {
		const reproducir = vi.spyOn(sonido, 'reproducir');
		vi.useFakeTimers();
		iniciarTemporizador(
			{ recetaId: 'galletas', receta: 'Galletas' },
			{ ms: 900000, texto: '15 minutos' }
		);
		expect(leerTexto(CLAVE)).not.toBeNull();
		const sigueVigente = avisos.programarAviso.mock.calls[0][1] as () => boolean;
		expect(sigueVigente()).toBe(true);

		detenerTemporizador();
		expect(sigueVigente()).toBe(false);
		vi.advanceTimersByTime(905000);

		expect(temporizador.estado).toBe('detenido');
		expect(llamadasTemporizador(reproducir)).toBe(0);
		expect(urgente.textContent).toBe('');
		expect(leerTexto(CLAVE)).toBe('');
		expect(avisos.cancelarAviso).toHaveBeenCalledTimes(1);
	});

	it('al empezar suena cuenta', () => {
		const reproducir = vi.spyOn(sonido, 'reproducir');

		iniciarTemporizador(
			{ recetaId: 'galletas', receta: 'Galletas' },
			{ ms: 900000, texto: '15 minutos' }
		);

		expect(reproducir).toHaveBeenCalledExactlyOnceWith('cuenta');
	});

	it('al detener suena cancelar', () => {
		iniciarTemporizador(
			{ recetaId: 'galletas', receta: 'Galletas' },
			{ ms: 900000, texto: '15 minutos' }
		);
		const reproducir = vi.spyOn(sonido, 'reproducir');

		detenerTemporizador();

		expect(reproducir).toHaveBeenCalledExactlyOnceWith('cancelar');
	});

	it('recuperar un temporizador que ya corría no suena', () => {
		const reproducir = vi.spyOn(sonido, 'reproducir');
		guardarTexto(
			CLAVE,
			JSON.stringify({
				recetaId: 'tarta',
				receta: 'Tarta',
				tandas: 1,
				texto: '5 min',
				fin: Date.now() + 300000
			})
		);

		recuperar();

		expect(temporizador.estado).toBe('corriendo');
		expect(reproducir).not.toHaveBeenCalled();
	});
});
