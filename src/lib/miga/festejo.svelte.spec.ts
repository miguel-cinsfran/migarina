import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AJUSTES } from '$lib/preferencias/ajustes';
import { sonido } from '$lib/sonido/sonido';
import { DURACION_FESTEJO_MS, cierraElPedido, estaFestejando, festejar } from './festejo.svelte';

let reproducir: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
	vi.useFakeTimers();
	localStorage.clear();
	reproducir = vi.spyOn(sonido, 'reproducir').mockImplementation(() => undefined);
});

afterEach(() => {
	vi.advanceTimersByTime(DURACION_FESTEJO_MS);
	vi.clearAllTimers();
	vi.useRealTimers();
	vi.restoreAllMocks();
	localStorage.clear();
});

describe('cierraElPedido', () => {
	it('cierra un pedido entregado sin saldo, pero no con saldo ni pendiente', () => {
		expect(cierraElPedido('entregado', 0)).toBe(true);
		expect(cierraElPedido('entregado', -50)).toBe(true);
		expect(cierraElPedido('entregado', 100)).toBe(false);
		expect(cierraElPedido('pendiente', 0)).toBe(false);
	});
});

describe('festejar', () => {
	it('mantiene el festejo 1800 ms y reinicia la cuenta en un festejo nuevo', () => {
		expect(estaFestejando()).toBe(false);
		expect(festejar()).toBe(true);
		expect(estaFestejando()).toBe(true);

		vi.advanceTimersByTime(1000);
		expect(festejar()).toBe(true);
		vi.advanceTimersByTime(DURACION_FESTEJO_MS - 1);
		expect(estaFestejando()).toBe(true);
		vi.advanceTimersByTime(1);
		expect(estaFestejando()).toBe(false);
	});

	it('suena miga-festejo con los sonidos de fábrica', () => {
		expect(festejar()).toBe(true);
		expect(reproducir).toHaveBeenCalledWith('miga-festejo');
	});

	it('con la preferencia vieja miga-suena-al-festejar en apagado sigue sonando', () => {
		localStorage.setItem('miga-suena-al-festejar', '0');

		expect(festejar()).toBe(true);
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('miga-festejo');
	});

	it('no suena con miga-sonidos en 0', () => {
		localStorage.setItem(AJUSTES.miga.sonidos.clave, '0');

		expect(festejar()).toBe(false);
		expect(estaFestejando()).toBe(true);
		expect(reproducir).not.toHaveBeenCalled();
	});

	it('sin mostrar a Miga no enciende el festejo ni suena miga-festejo', () => {
		localStorage.setItem(AJUSTES.miga.mostrar.clave, '0');

		expect(festejar()).toBe(false);
		expect(estaFestejando()).toBe(false);
		expect(reproducir).not.toHaveBeenCalled();
	});
});
