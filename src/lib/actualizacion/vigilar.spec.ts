import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { vigilarActualizaciones } from './vigilar';

const visibilidad = vi.hoisted(() => {
	const escuchas = new Set<() => void>();
	return {
		visibilityState: 'visible' as DocumentVisibilityState,
		escuchas,
		addEventListener: vi.fn((_tipo: string, fn: () => void) => {
			escuchas.add(fn);
		}),
		removeEventListener: vi.fn((_tipo: string, fn: () => void) => {
			escuchas.delete(fn);
		})
	};
});

function motorFalso() {
	return {
		escuchar: vi.fn(() => vi.fn()),
		alMostrarse: vi.fn(async () => undefined),
		alOcultarse: vi.fn(async () => undefined)
	};
}

function disparar() {
	for (const escucha of [...visibilidad.escuchas]) escucha();
}

beforeEach(() => {
	vi.stubGlobal('document', visibilidad);
	visibilidad.escuchas.clear();
	visibilidad.visibilityState = 'visible';
	visibilidad.addEventListener.mockClear();
	visibilidad.removeEventListener.mockClear();
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('vigilarActualizaciones', () => {
	it('escucha el motor y revisa al arrancar y cada vez que la aplicación se muestra', () => {
		const motor = motorFalso();
		const soltar = vigilarActualizaciones(() => true, motor as never);
		expect(motor.escuchar).toHaveBeenCalledOnce();
		expect(motor.alMostrarse).toHaveBeenCalledTimes(1);
		expect(visibilidad.addEventListener).toHaveBeenCalledExactlyOnceWith(
			'visibilitychange',
			expect.any(Function)
		);

		disparar();
		expect(motor.alMostrarse).toHaveBeenCalledTimes(2);
		expect(motor.alOcultarse).not.toHaveBeenCalled();

		visibilidad.visibilityState = 'hidden';
		disparar();
		expect(motor.alOcultarse).toHaveBeenCalledExactlyOnceWith(true);
		soltar();
	});

	it('al ocultarse pasa libre según la función y después de soltarla no escucha nada', () => {
		const motor = motorFalso();
		const soltarEscuchar = vi.fn();
		motor.escuchar.mockReturnValueOnce(soltarEscuchar);
		const libre = vi.fn(() => false);
		const soltar = vigilarActualizaciones(libre, motor as never);

		visibilidad.visibilityState = 'hidden';
		disparar();
		expect(libre).toHaveBeenCalledOnce();
		expect(motor.alOcultarse).toHaveBeenCalledExactlyOnceWith(false);

		soltar();
		expect(visibilidad.removeEventListener).toHaveBeenCalledExactlyOnceWith(
			'visibilitychange',
			expect.any(Function)
		);
		expect(soltarEscuchar).toHaveBeenCalledOnce();

		visibilidad.visibilityState = 'visible';
		disparar();
		expect(motor.alMostrarse).toHaveBeenCalledTimes(1);
		visibilidad.visibilityState = 'hidden';
		disparar();
		expect(motor.alOcultarse).toHaveBeenCalledTimes(1);
	});
});
