import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	avisar,
	huboAvisoReciente,
	limpiarAvisoVisible,
	obtenerAvisoVisible,
	resetearAvisoVisible
} from './avisar.svelte';

function ponerRegiones(): void {
	document.body.innerHTML =
		'<div id="live-polite" class="sr-only" aria-live="polite" aria-atomic="true"></div>' +
		'<div id="live-assertive" class="sr-only" aria-live="assertive" ' +
		'aria-atomic="true" role="alert"></div>';
}

const educada = () => document.getElementById('live-polite');
const urgente = () => document.getElementById('live-assertive');

beforeEach(() => {
	vi.useFakeTimers();
	ponerRegiones();
	resetearAvisoVisible();
});

afterEach(() => {
	vi.clearAllTimers();
	vi.useRealTimers();
	document.body.innerHTML = '';
});

describe('avisar', () => {
	it('muestra el aviso de éxito al instante y lo escribe en la región educada al segundo', () => {
		avisar('Cambios guardados.');
		expect(obtenerAvisoVisible()?.mensaje).toBe('Cambios guardados.');
		vi.advanceTimersByTime(999);
		expect(educada()?.textContent).toBe('');
		vi.advanceTimersByTime(1);

		expect(educada()?.textContent).toBe('Cambios guardados.');
		expect(urgente()?.textContent).toBe('');
	});

	it('sigue considerando reciente un aviso que espera por un cambio de foco', () => {
		avisar('Se agregó Óregano.');
		vi.advanceTimersByTime(700);
		document.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
		vi.advanceTimersByTime(500);

		expect(huboAvisoReciente()).toBe(true);
		expect(educada()?.textContent).toBe('');
		vi.advanceTimersByTime(500);

		expect(educada()?.textContent).toBe('Se agregó Óregano.');
		expect(huboAvisoReciente()).toBe(false);
	});

	it('escribe el aviso de error en la región urgente', () => {
		avisar('No se pudo guardar.', 'error');
		vi.advanceTimersByTime(50);

		expect(urgente()?.textContent).toBe('No se pudo guardar.');
		expect(educada()?.textContent).toBe('');
	});

	it('ignora un mensaje vacío', () => {
		avisar('');
		vi.advanceTimersByTime(60);

		expect(educada()?.textContent).toBe('');
		expect(obtenerAvisoVisible()).toBeNull();
	});

	it('guarda el último aviso visible con su tipo y un id nuevo', () => {
		avisar('Primero.');
		const anterior = obtenerAvisoVisible();
		avisar('Segundo.', 'error');
		const actual = obtenerAvisoVisible();

		expect(actual?.mensaje).toBe('Segundo.');
		expect(actual?.tipo).toBe('error');
		expect(actual?.id).toBeGreaterThan(anterior?.id ?? 0);
	});

	it('limpia el aviso visible', () => {
		avisar('Aviso.');
		expect(obtenerAvisoVisible()?.mensaje).toBe('Aviso.');

		limpiarAvisoVisible();

		expect(obtenerAvisoVisible()).toBeNull();
	});
});
