import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	borrarListaGuardada,
	claveDe,
	guardarListaGuardada,
	leerListaGuardada,
	type ListaGuardada
} from './lista-guardada';

const almacen = new Map<string, string>();
vi.stubGlobal('localStorage', {
	getItem: (clave: string) => almacen.get(clave) ?? null,
	setItem: (clave: string, valor: string) => void almacen.set(clave, valor),
	removeItem: (clave: string) => void almacen.delete(clave),
	clear: () => almacen.clear()
});

afterEach(() => {
	almacen.clear();
	vi.useRealTimers();
});

const ejemplo: ListaGuardada = {
	tandas: { pan: '2', galletas: '0.5' },
	mercancias: [{ refId: 'tuppers', nombre: 'Tuppers', cantidad: 3 }],
	enCasa: { harina: 500 },
	marcados: { 'ingrediente:azucar': 250 }
};

describe('lista guardada del mercado', () => {
	it('guarda y lee las tandas, las mercancías, lo que hay en casa y lo marcado', () => {
		guardarListaGuardada(ejemplo);

		expect(leerListaGuardada()).toEqual(ejemplo);
	});

	it('borra la lista completa', () => {
		guardarListaGuardada(ejemplo);
		borrarListaGuardada();

		expect(leerListaGuardada()).toBeNull();
	});

	it('lee como si no hubiera lista cuando el texto está roto o mal formado', () => {
		almacen.set('mercado', '{roto');
		expect(leerListaGuardada()).toBeNull();

		almacen.set('mercado', JSON.stringify({ tandas: [], mercancias: 'no' }));
		expect(leerListaGuardada()).toBeNull();

		almacen.set('mercado', JSON.stringify({ ...ejemplo, enCasa: { harina: 'mucho' } }));
		expect(leerListaGuardada()).toBeNull();
	});

	it('no vence con el paso del tiempo', () => {
		vi.useFakeTimers();
		const ahora = new Date('2026-01-01T00:00:00Z');
		vi.setSystemTime(ahora);
		guardarListaGuardada(ejemplo);

		vi.setSystemTime(new Date('2026-03-01T00:00:00Z'));
		expect(leerListaGuardada()).toEqual(ejemplo);
	});

	it('distinge un ingrediente y una mercancía con el mismo identificador', () => {
		expect(claveDe('ingrediente', 'tuppers')).not.toBe(claveDe('mercancia', 'tuppers'));
	});
});
