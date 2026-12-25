import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	guardarInterruptor,
	guardarNivel,
	guardarTexto,
	leerInterruptor,
	leerNivel,
	leerTexto
} from './guardadas';

function memoriaLocal(inicial: Record<string, string> = {}) {
	const datos = new Map(Object.entries(inicial));
	return {
		getItem: (clave: string) => datos.get(clave) ?? null,
		setItem: (clave: string, valor: string) => {
			datos.set(clave, valor);
		},
		removeItem: (clave: string) => {
			datos.delete(clave);
		}
	};
}

function almacenBloqueado() {
	return {
		getItem: () => {
			throw new Error('bloqueado');
		},
		setItem: () => {
			throw new Error('bloqueado');
		}
	};
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('leerTexto y guardarTexto', () => {
	it('sin nada guardado lee null', () => {
		vi.stubGlobal('localStorage', memoriaLocal());
		expect(leerTexto('clave')).toBeNull();
	});

	it('guarda y lee el texto', () => {
		const almacen = memoriaLocal();
		vi.stubGlobal('localStorage', almacen);
		guardarTexto('clave', 'valor');
		expect(leerTexto('clave')).toBe('valor');
	});

	it('sin almacenamiento lee null y guardar no lanza', () => {
		vi.stubGlobal('localStorage', almacenBloqueado());
		expect(leerTexto('clave')).toBeNull();
		expect(() => guardarTexto('clave', 'valor')).not.toThrow();
	});
});

describe('leerInterruptor y guardarInterruptor', () => {
	it('sin nada guardado devuelve la fábrica', () => {
		vi.stubGlobal('localStorage', memoriaLocal());
		expect(leerInterruptor('clave', true)).toBe(true);
		expect(leerInterruptor('clave', false)).toBe(false);
	});

	it.each([true, false])('guarda y lee %s', (valor) => {
		const almacen = memoriaLocal();
		vi.stubGlobal('localStorage', almacen);
		guardarInterruptor('clave', valor);
		expect(leerInterruptor('clave', !valor)).toBe(valor);
	});

	it('guarda 1 y 0', () => {
		const almacen = memoriaLocal();
		vi.stubGlobal('localStorage', almacen);
		guardarInterruptor('clave', true);
		expect(almacen.getItem('clave')).toBe('1');
		guardarInterruptor('clave', false);
		expect(almacen.getItem('clave')).toBe('0');
	});

	it('un valor ajeno devuelve la fábrica', () => {
		vi.stubGlobal('localStorage', memoriaLocal({ clave: 'true' }));
		expect(leerInterruptor('clave', false)).toBe(false);
	});

	it('sin almacenamiento devuelve la fábrica y guardar no lanza', () => {
		vi.stubGlobal('localStorage', almacenBloqueado());
		expect(leerInterruptor('clave', true)).toBe(true);
		expect(() => guardarInterruptor('clave', false)).not.toThrow();
	});
});

describe('leerNivel y guardarNivel', () => {
	it('sin nada guardado devuelve la fábrica', () => {
		vi.stubGlobal('localStorage', memoriaLocal());
		expect(leerNivel('clave', 0.4)).toBe(0.4);
	});

	it('guarda y lee el nivel', () => {
		vi.stubGlobal('localStorage', memoriaLocal());
		guardarNivel('clave', 0.35);
		expect(leerNivel('clave', 1)).toBe(0.35);
	});

	it.each([
		['1.7', 1],
		['-2', 0],
		['hola', 0.8],
		['', 0.8]
	])('con %s guardado lee %s', (guardado, esperado) => {
		vi.stubGlobal('localStorage', memoriaLocal({ clave: guardado }));
		expect(leerNivel('clave', 0.8)).toBe(esperado);
	});

	it('guardar acota entre 0 y 1', () => {
		const almacen = memoriaLocal();
		vi.stubGlobal('localStorage', almacen);
		guardarNivel('clave', 1.7);
		expect(almacen.getItem('clave')).toBe('1');
		guardarNivel('clave', -2);
		expect(almacen.getItem('clave')).toBe('0');
	});

	it('sin almacenamiento devuelve la fábrica y guardar no lanza', () => {
		vi.stubGlobal('localStorage', almacenBloqueado());
		expect(leerNivel('clave', 0.6)).toBe(0.6);
		expect(() => guardarNivel('clave', 0.5)).not.toThrow();
	});
});
