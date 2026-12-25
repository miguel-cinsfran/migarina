import { afterEach, describe, expect, it, vi } from 'vitest';
import { AJUSTES } from '$lib/preferencias/ajustes';
import { migaSeMuestra, mostrarAMiga } from './presencia';

function memoriaLocal(inicial: Record<string, string> = {}) {
	const datos = new Map(Object.entries(inicial));
	return {
		almacen: {
			getItem: (clave: string) => datos.get(clave) ?? null,
			setItem: (clave: string, valor: string) => {
				datos.set(clave, valor);
			}
		},
		datos
	};
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('presencia de Miga', () => {
	it('de fábrica se muestra y guarda el cambio bajo mostrar-miga', () => {
		const { almacen, datos } = memoriaLocal();
		vi.stubGlobal('localStorage', almacen);

		expect(AJUSTES.miga.mostrar.clave).toBe('mostrar-miga');
		expect(AJUSTES.miga.mostrar.fabrica).toBe(true);
		expect(migaSeMuestra()).toBe(true);

		mostrarAMiga(false);
		expect(datos.get('mostrar-miga')).toBe('0');
		expect(migaSeMuestra()).toBe(false);

		mostrarAMiga(true);
		expect(datos.get('mostrar-miga')).toBe('1');
		expect(migaSeMuestra()).toBe(true);
	});

	it('lee y cambia la presencia sin tocar las demás preferencias de Miga', () => {
		const inicial = {
			'mostrar-miga': '0',
			'miga-sonidos': '0',
			'miga-volumen': '0.4',
			'miga-anunciar-gestos': '0',
			'miga-movimiento': 'quieta'
		};
		const { almacen, datos } = memoriaLocal(inicial);
		vi.stubGlobal('localStorage', almacen);

		expect(migaSeMuestra()).toBe(false);
		mostrarAMiga(true);
		expect([...datos.entries()]).toEqual([
			['mostrar-miga', '1'],
			...Object.entries(inicial).slice(1)
		]);
	});
});
