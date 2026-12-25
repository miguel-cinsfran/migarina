import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	aplicarPreferenciaAspecto,
	aplicarTema,
	guardarAspecto,
	iniciarEscuchaSistema,
	leerAspecto,
	resolverTemaAspecto
} from './aspecto';

// El proyecto server corre en Node, sin navegador: los globales se
// reemplazan por dobles que registran lo que el modulo les pide.
function memoriaLocal(inicial: Record<string, string> = {}) {
	const datos = new Map(Object.entries(inicial));
	return {
		getItem: (clave: string) => datos.get(clave) ?? null,
		setItem: (clave: string, valor: string) => {
			datos.set(clave, valor);
		}
	};
}

function documentoFalso() {
	const fijados: Record<string, string> = {};
	const meta: Record<string, string> = {};
	const documento = {
		documentElement: {
			setAttribute: (nombre: string, valor: string) => {
				fijados[nombre] = valor;
			}
		},
		querySelector: () => ({
			setAttribute: (nombre: string, valor: string) => {
				meta[nombre] = valor;
			}
		})
	};
	return { documento, fijados, meta };
}

function consultaFalsa(enOscuro: boolean) {
	const oyentes = new Set<() => void>();
	const consulta = {
		matches: enOscuro,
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

describe('resolverTemaAspecto', () => {
	it.each([
		['sistema', false, 'claro'],
		['sistema', true, 'oscuro'],
		['claro', false, 'claro'],
		['claro', true, 'claro'],
		['oscuro', false, 'oscuro'],
		['oscuro', true, 'oscuro'],
		['contraste', false, 'contraste'],
		['contraste', true, 'contraste']
	] as const)(
		'resuelve %s con el telefono en oscuro %s como %s',
		(preferencia, enOscuro, esperado) => {
			expect(resolverTemaAspecto(preferencia, enOscuro)).toBe(esperado);
		}
	);
});

describe('leerAspecto y guardarAspecto', () => {
	it.each(['sistema', 'claro', 'oscuro', 'contraste'] as const)('guarda y lee %s', (valor) => {
		vi.stubGlobal('localStorage', memoriaLocal());
		guardarAspecto(valor);
		expect(leerAspecto()).toBe(valor);
	});

	it('sin valor guardado lee sistema', () => {
		vi.stubGlobal('localStorage', memoriaLocal());
		expect(leerAspecto()).toBe('sistema');
	});

	it('un valor desconocido se lee como sistema', () => {
		vi.stubGlobal('localStorage', memoriaLocal({ aspecto: 'sepia' }));
		expect(leerAspecto()).toBe('sistema');
	});

	it('si el almacenamiento falla, leer devuelve sistema y guardar no revienta', () => {
		vi.stubGlobal('localStorage', {
			getItem: () => {
				throw new Error('bloqueado');
			},
			setItem: () => {
				throw new Error('bloqueado');
			}
		});
		expect(leerAspecto()).toBe('sistema');
		expect(() => guardarAspecto('oscuro')).not.toThrow();
	});
});

describe('aplicarTema', () => {
	it.each([
		['claro', '#fbf6ee'],
		['oscuro', '#1d1814'],
		['contraste', '#000000']
	] as const)('pone data-tema %s con su color de fondo', (tema, fondo) => {
		const { documento, fijados, meta } = documentoFalso();
		vi.stubGlobal('document', documento);
		aplicarTema(tema);
		expect(fijados['data-tema']).toBe(tema);
		expect(meta['content']).toBe(fondo);
	});

	it('sin documento no revienta', () => {
		expect(() => aplicarTema('claro')).not.toThrow();
	});
});

describe('aplicarPreferenciaAspecto', () => {
	it('con sistema y el telefono en oscuro aplica oscuro', () => {
		vi.stubGlobal('localStorage', memoriaLocal({ aspecto: 'sistema' }));
		vi.stubGlobal('matchMedia', () => consultaFalsa(true));
		const { documento, fijados } = documentoFalso();
		vi.stubGlobal('document', documento);
		aplicarPreferenciaAspecto();
		expect(fijados['data-tema']).toBe('oscuro');
	});

	it('con sistema y el telefono en claro aplica claro', () => {
		vi.stubGlobal('localStorage', memoriaLocal({ aspecto: 'sistema' }));
		vi.stubGlobal('matchMedia', () => consultaFalsa(false));
		const { documento, fijados } = documentoFalso();
		vi.stubGlobal('document', documento);
		aplicarPreferenciaAspecto();
		expect(fijados['data-tema']).toBe('claro');
	});

	it('con preferencia explicita aplica esa aunque el telefono este en oscuro', () => {
		vi.stubGlobal('localStorage', memoriaLocal({ aspecto: 'claro' }));
		vi.stubGlobal('matchMedia', () => consultaFalsa(true));
		const { documento, fijados } = documentoFalso();
		vi.stubGlobal('document', documento);
		aplicarPreferenciaAspecto();
		expect(fijados['data-tema']).toBe('claro');
	});
});

describe('iniciarEscuchaSistema', () => {
	it('con preferencia sistema reaplica cuando el telefono cambia', () => {
		vi.stubGlobal('localStorage', memoriaLocal({ aspecto: 'sistema' }));
		const consulta = consultaFalsa(false);
		vi.stubGlobal('matchMedia', () => consulta);
		const { documento, fijados } = documentoFalso();
		vi.stubGlobal('document', documento);
		const dejarDeEscuchar = iniciarEscuchaSistema();
		expect(consulta.cantidadDeOyentes()).toBe(1);
		consulta.cambiar(true);
		expect(fijados['data-tema']).toBe('oscuro');
		dejarDeEscuchar();
	});

	it('con preferencia explicita no hace nada cuando el telefono cambia', () => {
		vi.stubGlobal('localStorage', memoriaLocal({ aspecto: 'oscuro' }));
		const consulta = consultaFalsa(false);
		vi.stubGlobal('matchMedia', () => consulta);
		const { documento, fijados } = documentoFalso();
		vi.stubGlobal('document', documento);
		const dejarDeEscuchar = iniciarEscuchaSistema();
		consulta.cambiar(true);
		expect(fijados['data-tema'] ?? 'sin cambios').toBe('sin cambios');
		dejarDeEscuchar();
	});

	it('dejar de escuchar frena la reaplicacion', () => {
		vi.stubGlobal('localStorage', memoriaLocal({ aspecto: 'sistema' }));
		const consulta = consultaFalsa(false);
		vi.stubGlobal('matchMedia', () => consulta);
		const { documento, fijados } = documentoFalso();
		vi.stubGlobal('document', documento);
		const dejarDeEscuchar = iniciarEscuchaSistema();
		dejarDeEscuchar();
		expect(consulta.cantidadDeOyentes()).toBe(0);
		consulta.cambiar(true);
		expect(fijados['data-tema'] ?? 'sin cambios').toBe('sin cambios');
	});
});
