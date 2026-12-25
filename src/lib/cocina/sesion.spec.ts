import { afterEach, describe, expect, it, vi } from 'vitest';
import { guardarTexto, leerTexto } from '$lib/preferencias/guardadas';
import { borrarSesion, guardarSesion, leerSesion, sesionConTandas } from './sesion';

const DOCE_HORAS = 12 * 60 * 60 * 1000;
const AHORA = Date.UTC(2026, 11, 23, 12, 0, 0);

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

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('sesiones de cocina', () => {
	it('recupera la cantidad, el paso y los ingredientes marcados', () => {
		vi.stubGlobal('localStorage', memoriaLocal());
		guardarSesion('galletas', { tandas: 2, indice: 1, marcados: ['harina'], tocadoEn: AHORA });

		expect(leerSesion('galletas', AHORA + 1000)).toEqual({
			tandas: 2,
			indice: 1,
			marcados: ['harina'],
			tocadoEn: AHORA
		});
		expect(JSON.parse(leerTexto('cocina') ?? '{}')).toEqual({
			galletas: { tandas: 2, indice: 1, marcados: ['harina'], tocadoEn: AHORA }
		});
	});

	it('empieza con una tanda cuando no hay sesión guardada', () => {
		vi.stubGlobal('localStorage', memoriaLocal());

		expect(leerSesion('galletas', AHORA)).toEqual({
			tandas: 1,
			indice: 0,
			marcados: [],
			tocadoEn: AHORA
		});
	});

	it('vence a las 12 horas y poda las vencidas al guardar', () => {
		vi.stubGlobal('localStorage', memoriaLocal());
		guardarSesion('galletas', { tandas: 1, indice: 2, marcados: ['harina'], tocadoEn: AHORA });

		expect(leerSesion('galletas', AHORA + DOCE_HORAS + 1)).toEqual({
			tandas: 1,
			indice: 0,
			marcados: [],
			tocadoEn: AHORA + DOCE_HORAS + 1
		});

		guardarSesion(
			'tarta',
			{ tandas: 1, indice: 0, marcados: [], tocadoEn: AHORA + DOCE_HORAS + 1 },
			AHORA + DOCE_HORAS + 1
		);
		expect(Object.keys(JSON.parse(leerTexto('cocina') ?? '{}'))).toEqual(['tarta']);
	});

	it('empieza de nuevo con lo guardado roto', () => {
		vi.stubGlobal('localStorage', memoriaLocal({ cocina: '{roto' }));
		expect(leerSesion('galletas', AHORA)).toEqual({
			tandas: 1,
			indice: 0,
			marcados: [],
			tocadoEn: AHORA
		});

		guardarTexto('cocina', JSON.stringify({ galletas: { tandas: 'dos', indice: -1 } }));
		expect(leerSesion('galletas', AHORA)).toEqual({
			tandas: 1,
			indice: 0,
			marcados: [],
			tocadoEn: AHORA
		});
	});

	it('borra la sesión de una receta sin tocar las demás', () => {
		vi.stubGlobal('localStorage', memoriaLocal());
		guardarSesion('galletas', { tandas: 1, indice: 1, marcados: [], tocadoEn: AHORA });
		guardarSesion('tarta', { tandas: 1, indice: 2, marcados: [], tocadoEn: AHORA });

		borrarSesion('galletas', AHORA);
		expect(leerSesion('galletas', AHORA)).toEqual({
			tandas: 1,
			indice: 0,
			marcados: [],
			tocadoEn: AHORA
		});
		expect(leerSesion('tarta', AHORA).indice).toBe(2);
	});
});

describe('tandas pedidas al llegar', () => {
	it('aplica las tandas cuando la sesión no tiene avance', () => {
		const sesion = { tandas: 1, indice: 0, marcados: [], tocadoEn: AHORA };

		expect(sesionConTandas(sesion, 2.5)).toEqual({
			sesion: { tandas: 2.5, indice: 0, marcados: [], tocadoEn: AHORA },
			conservada: false
		});
		expect(sesionConTandas(sesion, null)).toEqual({ sesion, conservada: false });
	});

	it('conserva el paso, lo marcado y la cantidad si ya se estaba cocinando', () => {
		const sesion = { tandas: 1, indice: 1, marcados: ['harina'], tocadoEn: AHORA };

		expect(sesionConTandas(sesion, 2)).toEqual({ sesion, conservada: true });
		expect(sesionConTandas(sesion, 1)).toEqual({ sesion, conservada: false });
	});
});
