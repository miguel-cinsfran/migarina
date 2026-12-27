import { afterEach, describe, expect, it, vi } from 'vitest';
import { AJUSTES, interruptor, nivel, opcion } from './ajustes';

function memoriaLocal(inicial: Record<string, string> = {}) {
	const datos = new Map(Object.entries(inicial));
	return {
		getItem: (clave: string) => datos.get(clave) ?? null,
		setItem: (clave: string, valor: string) => {
			datos.set(clave, valor);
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

describe('fábricas de preferencias', () => {
	it('toda la tabla declara su clave y su valor de fábrica', () => {
		vi.stubGlobal('localStorage', memoriaLocal());
		const tabla = [
			[AJUSTES.aspecto, 'aspecto', 'sistema'],
			[AJUSTES.animaciones, 'animaciones', 'activadas'],
			[AJUSTES.efectos.volumen, 'volumen-efectos', 1],
			[AJUSTES.efectos.tema, 'tema-sonidos', 'reposteria'],
			[AJUSTES.musica.activada, 'musica-activada', true],
			[AJUSTES.musica.volumen, 'musica-volumen', 0.15],
			[AJUSTES.miga.mostrar, 'mostrar-miga', true],
			[AJUSTES.miga.sonidos, 'miga-sonidos', true],
			[AJUSTES.miga.volumen, 'miga-volumen', 1],
			[AJUSTES.miga.anunciarGestos, 'miga-anunciar-gestos', true],
			[AJUSTES.miga.movimiento, 'miga-movimiento', 'sola'],
			[AJUSTES.respaldo.automatica, 'copia-automatica', true]
		] as const;
		for (const [ajuste, clave, fabrica] of tabla) {
			expect(ajuste.clave).toBe(clave);
			expect(ajuste.fabrica).toBe(fabrica);
			expect(ajuste.leer()).toBe(fabrica);
		}
		expect(Object.keys(AJUSTES.musica)).toEqual(['activada', 'volumen']);
		expect(Object.keys(AJUSTES.miga)).toEqual([
			'mostrar',
			'sonidos',
			'volumen',
			'anunciarGestos',
			'movimiento'
		]);
		expect(Object.keys(AJUSTES.respaldo)).toEqual(['automatica']);
	});

	it('las preferencias viejas de Miga se ignoran', () => {
		vi.stubGlobal(
			'localStorage',
			memoriaLocal({
				'miga-suena-al-tocar': '0',
				'miga-suena-en-espera': '1',
				'miga-suena-al-festejar': '0',
				'miga-cada-cuanto': 'seguido'
			})
		);
		expect(AJUSTES.miga.sonidos.leer()).toBe(true);
		expect(AJUSTES.miga.anunciarGestos.leer()).toBe(true);
		expect(AJUSTES.miga.movimiento.leer()).toBe('sola');
	});

	it('quien apagó anunciar gestos conserva su preferencia', () => {
		vi.stubGlobal('localStorage', memoriaLocal({ 'miga-anunciar-gestos': '0' }));
		expect(AJUSTES.miga.anunciarGestos.leer()).toBe(false);
	});
});

describe('interruptor', () => {
	const ajuste = interruptor('prueba-interruptor', true);

	it('sin nada guardado lee la fábrica', () => {
		vi.stubGlobal('localStorage', memoriaLocal());
		expect(ajuste.leer()).toBe(true);
	});

	it.each([true, false])('guarda y lee %s', (valor) => {
		vi.stubGlobal('localStorage', memoriaLocal());
		ajuste.guardar(valor);
		expect(ajuste.leer()).toBe(valor);
	});

	it('sin almacenamiento lee la fábrica y guardar no lanza', () => {
		vi.stubGlobal('localStorage', almacenBloqueado());
		expect(ajuste.leer()).toBe(true);
		expect(() => ajuste.guardar(false)).not.toThrow();
	});
});

describe('nivel', () => {
	const ajuste = nivel('prueba-nivel', 1);

	it('sin nada guardado lee la fábrica', () => {
		vi.stubGlobal('localStorage', memoriaLocal());
		expect(ajuste.leer()).toBe(1);
	});

	it('guarda y lee el nivel', () => {
		vi.stubGlobal('localStorage', memoriaLocal());
		ajuste.guardar(0.4);
		expect(ajuste.leer()).toBe(0.4);
	});

	it('sin almacenamiento lee la fábrica y guardar no lanza', () => {
		vi.stubGlobal('localStorage', almacenBloqueado());
		expect(ajuste.leer()).toBe(1);
		expect(() => ajuste.guardar(0.4)).not.toThrow();
	});
});

describe('opcion', () => {
	const ajuste = opcion('prueba-opcion', ['a', 'b', 'c'] as const, 'b');

	it('sin nada guardado lee la fábrica', () => {
		vi.stubGlobal('localStorage', memoriaLocal());
		expect(ajuste.leer()).toBe('b');
	});

	it.each(['a', 'b', 'c'] as const)('guarda y lee %s', (valor) => {
		vi.stubGlobal('localStorage', memoriaLocal());
		ajuste.guardar(valor);
		expect(ajuste.leer()).toBe(valor);
	});

	it('una opción desconocida lee la fábrica', () => {
		vi.stubGlobal('localStorage', memoriaLocal({ 'prueba-opcion': 'desconocida' }));
		expect(ajuste.leer()).toBe('b');
	});

	it('sin almacenamiento lee la fábrica y guardar no lanza', () => {
		vi.stubGlobal('localStorage', almacenBloqueado());
		expect(ajuste.leer()).toBe('b');
		expect(() => ajuste.guardar('a')).not.toThrow();
	});
});
