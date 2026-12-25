import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	anunciarAssertive,
	anunciarConFocoQuieto,
	anunciarPolite,
	hayAvisoEnEspera
} from './live-region';

function ponerRegiones(): void {
	document.body.innerHTML =
		'<div id="live-polite" class="sr-only" aria-live="polite" aria-atomic="true"></div>' +
		'<div id="live-assertive" class="sr-only" aria-live="assertive" ' +
		'aria-atomic="true" role="alert"></div>';
}

const educada = () => document.getElementById('live-polite');
const urgente = () => document.getElementById('live-assertive');

function moverFoco(): void {
	document.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
}

afterEach(() => {
	vi.clearAllTimers();
	vi.useRealTimers();
	document.body.innerHTML = '';
});

describe('regiones de anuncio globales', () => {
	it('espera 50 ms antes de escribir en la región educada', () => {
		vi.useFakeTimers();
		ponerRegiones();

		anunciarPolite('Aviso de prueba');

		expect(educada()?.textContent).toBe('');
		vi.advanceTimersByTime(49);
		expect(educada()?.textContent).toBe('');
		vi.advanceTimersByTime(1);
		expect(educada()?.textContent).toBe('Aviso de prueba');
	});

	it('un aviso nuevo reemplaza al anterior', () => {
		vi.useFakeTimers();
		ponerRegiones();

		anunciarPolite('Primero');
		vi.advanceTimersByTime(50);
		anunciarPolite('Segundo');
		vi.advanceTimersByTime(50);

		expect(educada()?.textContent).toBe('Segundo');
	});

	it('vacia la región a los 10 segundos de escrito', () => {
		vi.useFakeTimers();
		ponerRegiones();

		anunciarPolite('Aviso');
		vi.advanceTimersByTime(50);
		expect(educada()?.textContent).toBe('Aviso');
		vi.advanceTimersByTime(9999);
		expect(educada()?.textContent).toBe('Aviso');
		vi.advanceTimersByTime(1);
		expect(educada()?.textContent).toBe('');
	});

	it('no lanza cuando la región no está en el documento', () => {
		document.body.innerHTML = '<p>sin regiones</p>';

		expect(() => anunciarPolite('Aviso')).not.toThrow();
		expect(() => anunciarAssertive('Aviso')).not.toThrow();
	});

	it('ignora los mensajes vacíos', () => {
		vi.useFakeTimers();
		ponerRegiones();

		anunciarPolite('');
		vi.advanceTimersByTime(60);

		expect(educada()?.textContent).toBe('');
	});

	it('escribe el aviso urgente en su propia región', () => {
		vi.useFakeTimers();
		ponerRegiones();

		anunciarAssertive('Urgente');
		vi.advanceTimersByTime(50);

		expect(urgente()?.textContent).toBe('Urgente');
		expect(educada()?.textContent).toBe('');
	});
});

describe('avisos con el foco quieto', () => {
	it('espera un segundo desde la llamada antes de escribir y limpia a los 10 segundos de escrito', () => {
		vi.useFakeTimers();
		ponerRegiones();

		anunciarConFocoQuieto('Aviso quieto');
		expect(hayAvisoEnEspera()).toBe(true);
		vi.advanceTimersByTime(999);
		expect(educada()?.textContent).toBe('');
		expect(hayAvisoEnEspera()).toBe(true);
		vi.advanceTimersByTime(1);

		expect(educada()?.textContent).toBe('Aviso quieto');
		expect(hayAvisoEnEspera()).toBe(false);
		vi.advanceTimersByTime(9999);
		expect(educada()?.textContent).toBe('Aviso quieto');
		vi.advanceTimersByTime(1);
		expect(educada()?.textContent).toBe('');
	});

	it('un focusin a los 700 ms corre la escritura hasta los 1700', () => {
		vi.useFakeTimers();
		ponerRegiones();

		anunciarConFocoQuieto('Aviso con foco');
		vi.advanceTimersByTime(700);
		moverFoco();
		vi.advanceTimersByTime(999);
		expect(educada()?.textContent).toBe('');
		vi.advanceTimersByTime(1);

		expect(educada()?.textContent).toBe('Aviso con foco');
		expect(hayAvisoEnEspera()).toBe(false);
	});

	it('con el foco moviéndose cada 500 ms escribe al tope de 4000', () => {
		vi.useFakeTimers();
		ponerRegiones();

		anunciarConFocoQuieto('Aviso tope');
		for (let paso = 0; paso < 7; paso += 1) {
			vi.advanceTimersByTime(500);
			moverFoco();
		}
		vi.advanceTimersByTime(499);
		expect(educada()?.textContent).toBe('');
		vi.advanceTimersByTime(1);

		expect(educada()?.textContent).toBe('Aviso tope');
		expect(hayAvisoEnEspera()).toBe(false);
		moverFoco();
		vi.advanceTimersByTime(1000);
		expect(educada()?.textContent).toBe('Aviso tope');
	});

	it('un anuncio posterior reemplaza al que espera sin dejar oyentes', () => {
		vi.useFakeTimers();
		ponerRegiones();

		anunciarConFocoQuieto('Viejo');
		vi.advanceTimersByTime(300);
		anunciarPolite('Nuevo');
		expect(hayAvisoEnEspera()).toBe(false);
		vi.advanceTimersByTime(50);
		expect(educada()?.textContent).toBe('Nuevo');

		moverFoco();
		vi.advanceTimersByTime(10000);
		expect(educada()?.textContent).toBe('');
		expect(hayAvisoEnEspera()).toBe(false);
	});

	it('quita el oyente si la región desaparece durante la espera', () => {
		vi.useFakeTimers();
		ponerRegiones();
		const agregar = vi.spyOn(document, 'addEventListener');
		const quitar = vi.spyOn(document, 'removeEventListener');

		anunciarConFocoQuieto('Aviso sin región');
		const oyente = agregar.mock.calls.find(([tipo]) => tipo === 'focusin')?.[1];
		document.body.innerHTML = '';
		moverFoco();

		expect(hayAvisoEnEspera()).toBe(false);
		expect(quitar).toHaveBeenCalledWith('focusin', oyente);
		vi.advanceTimersByTime(5000);
		expect(() => moverFoco()).not.toThrow();
	});
});
