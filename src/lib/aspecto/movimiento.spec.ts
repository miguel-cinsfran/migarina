import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	CLAVE_QUITAR_ANIMACIONES,
	aplicarMovimiento,
	guardarAnimaciones,
	iniciarEscuchaMovimiento,
	leerAnimaciones,
	resolverMovimiento,
	sistemaReduceMovimiento
} from './movimiento';
import { AJUSTES } from '$lib/preferencias/ajustes';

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

function documentoFalso() {
	const fijados: Record<string, string> = {};
	return {
		documento: {
			documentElement: {
				setAttribute: (nombre: string, valor: string) => {
					fijados[nombre] = valor;
				}
			}
		},
		fijados
	};
}

function consultaFalsa(reduce: boolean) {
	const oyentes = new Set<() => void>();
	const consulta = {
		matches: reduce,
		addEventListener: (_nombre: string, fn: () => void) => {
			oyentes.add(fn);
		},
		removeEventListener: (_nombre: string, fn: () => void) => {
			oyentes.delete(fn);
		},
		cambiar(valor: boolean) {
			consulta.matches = valor;
			oyentes.forEach((fn) => fn());
		},
		cantidadDeOyentes() {
			return oyentes.size;
		}
	};
	return consulta;
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('resolverMovimiento', () => {
	it.each([
		['activadas', false, true],
		['activadas', true, true],
		['desactivadas', false, false],
		['desactivadas', true, false],
		['sistema', false, true],
		['sistema', true, false]
	] as const)('con %s y sistema reducido %s queda activo %s', (preferencia, reduce, esperado) => {
		expect(resolverMovimiento(preferencia, reduce)).toBe(esperado);
	});
});

describe('leerAnimaciones y guardarAnimaciones', () => {
	it('sin nada guardado lee activadas', () => {
		vi.stubGlobal('localStorage', memoriaLocal());
		expect(leerAnimaciones()).toBe('activadas');
	});

	it.each(['sistema', 'activadas', 'desactivadas'] as const)('guarda y lee %s', (valor) => {
		vi.stubGlobal('localStorage', memoriaLocal());
		guardarAnimaciones(valor);
		expect(leerAnimaciones()).toBe(valor);
	});

	it('con la clave nueva, la vieja no manda', () => {
		vi.stubGlobal(
			'localStorage',
			memoriaLocal({
				[AJUSTES.animaciones.clave]: 'activadas',
				[CLAVE_QUITAR_ANIMACIONES]: 'true'
			})
		);
		expect(leerAnimaciones()).toBe('activadas');
	});

	it.each([
		['true', 'desactivadas'],
		['false', 'activadas']
	] as const)('migra la vieja clave %s a %s', (vieja, esperado) => {
		vi.stubGlobal('localStorage', memoriaLocal({ [CLAVE_QUITAR_ANIMACIONES]: vieja }));
		expect(leerAnimaciones()).toBe(esperado);
	});

	it('guardarAnimaciones borra la clave vieja', () => {
		const almacen = memoriaLocal({ [CLAVE_QUITAR_ANIMACIONES]: 'true' });
		vi.stubGlobal('localStorage', almacen);
		guardarAnimaciones('sistema');
		expect(almacen.getItem(CLAVE_QUITAR_ANIMACIONES)).toBeNull();
		expect(almacen.getItem(AJUSTES.animaciones.clave)).toBe('sistema');
	});

	it('sin almacenamiento lee activadas y guardar no lanza', () => {
		vi.stubGlobal('localStorage', {
			getItem: () => {
				throw new Error('bloqueado');
			},
			setItem: () => {
				throw new Error('bloqueado');
			},
			removeItem: () => {
				throw new Error('bloqueado');
			}
		});
		expect(leerAnimaciones()).toBe('activadas');
		expect(() => guardarAnimaciones('desactivadas')).not.toThrow();
	});
});

describe('sistemaReduceMovimiento', () => {
	it('lee la preferencia del sistema', () => {
		vi.stubGlobal('matchMedia', () => consultaFalsa(true));
		expect(sistemaReduceMovimiento()).toBe(true);
	});

	it('sin consulta del sistema da false', () => {
		expect(sistemaReduceMovimiento()).toBe(false);
	});
});

describe('aplicarMovimiento', () => {
	it.each([
		[undefined, false, 'activo'],
		[undefined, true, 'activo'],
		['sistema', false, 'activo'],
		['sistema', true, 'quieto'],
		['activadas', false, 'activo'],
		['activadas', true, 'activo'],
		['desactivadas', false, 'quieto'],
		['desactivadas', true, 'quieto']
	] as const)(
		'con %s y sistema reducido %s escribe data-movimiento %s',
		(preferencia, reduce, esperado) => {
			vi.stubGlobal(
				'localStorage',
				memoriaLocal(preferencia ? { [AJUSTES.animaciones.clave]: preferencia } : {})
			);
			vi.stubGlobal('matchMedia', () => consultaFalsa(reduce));
			const { documento, fijados } = documentoFalso();
			vi.stubGlobal('document', documento);
			aplicarMovimiento();
			expect(fijados['data-movimiento']).toBe(esperado);
		}
	);

	it('respeta la vieja clave al aplicar', () => {
		vi.stubGlobal('localStorage', memoriaLocal({ [CLAVE_QUITAR_ANIMACIONES]: 'true' }));
		vi.stubGlobal('matchMedia', () => consultaFalsa(false));
		const { documento, fijados } = documentoFalso();
		vi.stubGlobal('document', documento);
		aplicarMovimiento();
		expect(fijados['data-movimiento']).toBe('quieto');
	});

	it('sin documento no revienta', () => {
		expect(() => aplicarMovimiento()).not.toThrow();
	});
});

describe('iniciarEscuchaMovimiento', () => {
	it('con sistema reaplica al cambiar el sistema y deja de escuchar al limpiar', () => {
		vi.stubGlobal('localStorage', memoriaLocal({ [AJUSTES.animaciones.clave]: 'sistema' }));
		const consulta = consultaFalsa(false);
		vi.stubGlobal('matchMedia', () => consulta);
		const { documento, fijados } = documentoFalso();
		vi.stubGlobal('document', documento);
		const dejarDeEscuchar = iniciarEscuchaMovimiento();
		expect(consulta.cantidadDeOyentes()).toBe(1);
		consulta.cambiar(true);
		expect(fijados['data-movimiento']).toBe('quieto');
		dejarDeEscuchar();
		expect(consulta.cantidadDeOyentes()).toBe(0);
		consulta.cambiar(false);
		expect(fijados['data-movimiento']).toBe('quieto');
	});

	it('con activadas no cambia aunque el sistema quite el movimiento', () => {
		vi.stubGlobal('localStorage', memoriaLocal());
		const consulta = consultaFalsa(false);
		vi.stubGlobal('matchMedia', () => consulta);
		const { documento, fijados } = documentoFalso();
		vi.stubGlobal('document', documento);
		const dejarDeEscuchar = iniciarEscuchaMovimiento();
		consulta.cambiar(true);
		expect(fijados['data-movimiento']).toBe('activo');
		dejarDeEscuchar();
	});
});
