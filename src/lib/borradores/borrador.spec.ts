import { afterEach, describe, expect, it, vi } from 'vitest';
import { guardarTexto, leerTexto } from '$lib/preferencias/guardadas';
import { borrarBorrador, guardarBorrador, leerBorrador } from './borrador';

const AHORA = Date.UTC(2026, 11, 24, 12, 0, 0);
const SIETE_DIAS = 7 * 24 * 60 * 60 * 1000;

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

describe('borradores de formularios', () => {
	it('guarda una entrada por formulario bajo una sola clave, con los campos como texto', () => {
		vi.stubGlobal('localStorage', memoriaLocal());
		guardarBorrador('pedido-nuevo', { seleccion: 'nuevo', notas: 'Sin azúcar' }, AHORA);
		guardarBorrador('receta-nueva', { nombre: 'Galletas', piezas: '36' }, AHORA + 1000);

		expect(leerBorrador('pedido-nuevo', AHORA + 1000)).toEqual({
			campos: { seleccion: 'nuevo', notas: 'Sin azúcar' },
			tocadoEn: AHORA
		});
		expect(Object.keys(JSON.parse(leerTexto('borradores') ?? '{}')).sort()).toEqual([
			'pedido-nuevo',
			'receta-nueva'
		]);
	});

	it('vence a los siete días y poda los vencidos al guardar', () => {
		vi.stubGlobal('localStorage', memoriaLocal());
		guardarBorrador('pedido-nuevo', { notas: 'Sin azúcar' }, AHORA);

		expect(leerBorrador('pedido-nuevo', AHORA + SIETE_DIAS)).not.toBeNull();
		expect(leerBorrador('pedido-nuevo', AHORA + SIETE_DIAS + 60 * 1000)).toBeNull();

		guardarBorrador('receta-nueva', { nombre: 'Galletas' }, AHORA + SIETE_DIAS + 60 * 1000);
		expect(Object.keys(JSON.parse(leerTexto('borradores') ?? '{}'))).toEqual(['receta-nueva']);
	});

	it('lee como si no hubiera borrador cuando el almacenamiento o la entrada están rotos', () => {
		vi.stubGlobal('localStorage', memoriaLocal({ borradores: '{roto' }));
		expect(leerBorrador('pedido-nuevo', AHORA)).toBeNull();

		guardarTexto(
			'borradores',
			JSON.stringify({
				'pedido-nuevo': { campos: { notas: 42 }, tocadoEn: AHORA },
				'receta-nueva': { campos: { nombre: 'Galletas' }, tocadoEn: 'ayer' },
				'ingrediente-nuevo': ['no', 'es', 'un', 'objeto'],
				'mercancia-nueva': { campos: {}, tocadoEn: AHORA }
			})
		);
		expect(leerBorrador('pedido-nuevo', AHORA)).toBeNull();
		expect(leerBorrador('receta-nueva', AHORA)).toBeNull();
		expect(leerBorrador('ingrediente-nuevo', AHORA)).toBeNull();
		expect(leerBorrador('mercancia-nueva', AHORA)).toBeNull();
	});

	it('borra solo el borrador pedido', () => {
		vi.stubGlobal('localStorage', memoriaLocal());
		guardarBorrador('pedido-nuevo', { notas: 'Sin azúcar' }, AHORA);
		guardarBorrador('receta-nueva', { nombre: 'Galletas' }, AHORA);

		borrarBorrador('pedido-nuevo', AHORA);
		expect(leerBorrador('pedido-nuevo', AHORA)).toBeNull();
		expect(leerBorrador('receta-nueva', AHORA)?.campos.nombre).toBe('Galletas');
	});
});
