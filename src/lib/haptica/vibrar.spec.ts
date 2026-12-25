import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const dobles = vi.hoisted(() => ({
	esNativo: vi.fn(() => true),
	vibrarPlugin: vi.fn(async () => undefined),
	vibrarNavegador: vi.fn(() => true)
}));

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: dobles.esNativo } }));
vi.mock('@capacitor/haptics', () => ({ Haptics: { vibrate: dobles.vibrarPlugin } }));

import { vibrar } from './vibrar';

describe('vibrar', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.clearAllMocks();
		dobles.esNativo.mockReturnValue(true);
		dobles.vibrarPlugin.mockResolvedValue(undefined);
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	it('vibra un pulso corto en nativo', async () => {
		vibrar('corto');
		await vi.advanceTimersByTimeAsync(0);
		expect(dobles.vibrarPlugin).toHaveBeenCalledWith({ duration: 15 });
	});

	it('encadena los dos pulsos de doble en nativo', async () => {
		vibrar('doble');
		await vi.advanceTimersByTimeAsync(0);
		expect(dobles.vibrarPlugin).toHaveBeenNthCalledWith(1, { duration: 20 });
		await vi.advanceTimersByTimeAsync(80);
		expect(dobles.vibrarPlugin).toHaveBeenNthCalledWith(2, { duration: 20 });
		expect(dobles.vibrarPlugin).toHaveBeenCalledTimes(2);
	});

	it('encadena los pulsos de error con su pausa en nativo', async () => {
		vibrar('error');
		await vi.advanceTimersByTimeAsync(0);
		expect(dobles.vibrarPlugin).toHaveBeenNthCalledWith(1, { duration: 30 });
		await vi.advanceTimersByTimeAsync(80);
		expect(dobles.vibrarPlugin).toHaveBeenNthCalledWith(2, { duration: 30 });
		expect(dobles.vibrarPlugin).toHaveBeenCalledTimes(2);
	});

	it.each([
		['corto', 15],
		['doble', [20, 60, 20]],
		['error', [30, 50, 30]]
	] as const)('usa el patrón de %s fuera de nativo', (tipo, patron) => {
		dobles.esNativo.mockReturnValue(false);
		vi.stubGlobal('navigator', { vibrate: dobles.vibrarNavegador });

		vibrar(tipo);

		expect(dobles.vibrarNavegador).toHaveBeenCalledWith(patron);
		expect(dobles.vibrarPlugin).not.toHaveBeenCalled();
	});

	it('no lanza si el aparato no vibra', () => {
		dobles.esNativo.mockReturnValue(false);
		vi.stubGlobal('navigator', {});

		expect(() => vibrar('corto')).not.toThrow();
	});

	it('no lanza si el plugin rechaza', async () => {
		dobles.vibrarPlugin.mockRejectedValue(new Error('sin vibración'));

		expect(() => vibrar('error')).not.toThrow();
		await vi.advanceTimersByTimeAsync(200);
		expect(dobles.vibrarPlugin).toHaveBeenCalledTimes(2);
	});
});
