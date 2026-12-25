import { afterEach, describe, expect, it } from 'vitest';
import {
	obtenerVolver,
	quitarVolver,
	registrarVolver,
	reiniciarVolver,
	type ManejadorVolver
} from './atras-pantalla';

afterEach(() => {
	reiniciarVolver();
});

describe('atras-pantalla', () => {
	it('sin manejadores devuelve null', () => {
		expect(obtenerVolver()).toBeNull();
	});

	it('el último registrado manda', () => {
		const primero: ManejadorVolver = () => undefined;
		const segundo: ManejadorVolver = () => undefined;
		registrarVolver(primero);
		registrarVolver(segundo);
		expect(obtenerVolver()).toBe(segundo);
	});

	it('quitar devuelve el anterior', () => {
		const primero: ManejadorVolver = () => undefined;
		const segundo: ManejadorVolver = () => undefined;
		registrarVolver(primero);
		registrarVolver(segundo);
		quitarVolver(segundo);
		expect(obtenerVolver()).toBe(primero);
	});

	it('quitar dos veces no rompe y deja null', () => {
		const unico: ManejadorVolver = () => undefined;
		registrarVolver(unico);
		quitarVolver(unico);
		quitarVolver(unico);
		expect(obtenerVolver()).toBeNull();
	});

	it('quitar uno que no está deja la pila como está', () => {
		const dentro: ManejadorVolver = () => undefined;
		const fuera: ManejadorVolver = () => undefined;
		registrarVolver(dentro);
		quitarVolver(fuera);
		expect(obtenerVolver()).toBe(dentro);
	});

	it('quitar saca la última aparición cuando se registró dos veces', () => {
		const repetido: ManejadorVolver = () => undefined;
		const otro: ManejadorVolver = () => undefined;
		registrarVolver(repetido);
		registrarVolver(otro);
		registrarVolver(repetido);
		quitarVolver(repetido);
		expect(obtenerVolver()).toBe(otro);
	});

	it('reiniciar vacía la pila', () => {
		registrarVolver(() => undefined);
		reiniciarVolver();
		expect(obtenerVolver()).toBeNull();
	});
});
