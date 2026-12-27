import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const dobles = vi.hoisted(() => ({
	esNativo: vi.fn(() => true),
	otraApp: vi.fn()
}));

vi.mock('@capacitor/core', () => ({
	Capacitor: { isNativePlatform: dobles.esNativo },
	registerPlugin: () => ({ otraApp: dobles.otraApp })
}));

import { suenaOtraApp } from './otra-app';

beforeEach(() => {
	vi.clearAllMocks();
	dobles.esNativo.mockReturnValue(true);
});

afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
});

describe('consulta de otra app', () => {
	it('en el navegador responde falso sin llamar al plugin', async () => {
		dobles.esNativo.mockReturnValue(false);

		await expect(suenaOtraApp()).resolves.toBe(false);
		expect(dobles.otraApp).not.toHaveBeenCalled();
	});

	it('si el plugin responde antes no deja temporizadores vivos', async () => {
		vi.useFakeTimers();
		dobles.otraApp.mockResolvedValueOnce({ sonando: true });

		await expect(suenaOtraApp()).resolves.toBe(true);
		expect(vi.getTimerCount()).toBe(0);
	});

	it('si el plugin rechaza responde falso', async () => {
		vi.useFakeTimers();
		dobles.otraApp.mockRejectedValueOnce(new Error('falló'));

		await expect(suenaOtraApp()).resolves.toBe(false);
		expect(vi.getTimerCount()).toBe(0);
	});

	it('si el plugin tarda más de 300 ms responde falso', async () => {
		vi.useFakeTimers();
		let resolver!: (valor: { sonando: boolean }) => void;
		dobles.otraApp.mockReturnValueOnce(
			new Promise((listo) => {
				resolver = listo;
			})
		);
		let respuesta: boolean | undefined;
		void suenaOtraApp().then((valor) => {
			respuesta = valor;
		});

		await vi.advanceTimersByTimeAsync(299);
		expect(respuesta).toBeUndefined();
		await vi.advanceTimersByTimeAsync(1);
		expect(respuesta).toBe(false);

		resolver({ sonando: true });
		await vi.advanceTimersByTimeAsync(0);
		expect(vi.getTimerCount()).toBe(0);
	});
});
