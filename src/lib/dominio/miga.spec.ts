import { describe, expect, it } from 'vitest';
import {
	GESTOS_DE_ESPERA,
	GESTOS_MIGA,
	PASO_DEL_SUENO_MS,
	type GestoMiga,
	duracionDeGesto,
	esCosquilla,
	esDeNoche,
	esperaHastaElProximo,
	proximaEntrega,
	siguienteGesto,
	situacionDeIngredientes,
	situacionDeMercancias,
	situacionDeRecetas,
	ultimoPrecioAnotado
} from './miga';

const ahora = new Date(2026, 11, 23, 12, 0, 0).getTime();

describe('gestos de espera de Miga', () => {
	it('recorre los veintinueve gestos sin repetir y no abre el ciclo nuevo con el último', () => {
		const azar = () => 0;
		expect(GESTOS_DE_ESPERA).toHaveLength(29);
		expect(GESTOS_DE_ESPERA).not.toContain('bienvenida');
		for (const gesto of ['adormecerse', 'acostarse', 'dormirse']) {
			expect(GESTOS_MIGA).toContain(gesto);
			expect(GESTOS_DE_ESPERA).not.toContain(gesto);
		}
		expect(PASO_DEL_SUENO_MS).toBe(20000);
		let pendientes: GestoMiga[] = [...GESTOS_DE_ESPERA].reverse();
		let ultimo: GestoMiga | null = null;
		const salida: string[] = [];
		for (let i = 0; i < 29; i++) {
			const paso: { elegido: GestoMiga; pendientes: GestoMiga[] } = siguienteGesto(
				GESTOS_DE_ESPERA,
				pendientes,
				ultimo,
				azar
			);
			salida.push(paso.elegido);
			pendientes = paso.pendientes;
			ultimo = paso.elegido;
		}
		expect(new Set(salida).size).toBe(29);
		const trigesimo = siguienteGesto(GESTOS_DE_ESPERA, pendientes, ultimo, azar);
		expect(trigesimo.elegido).not.toBe(ultimo);
	});

	it('reparte cualquier lista sin repetir, también las frases', () => {
		const fraseA = { texto: 'Miga se estira.', gesto: 'estirarse' as const };
		const fraseB = { texto: 'Miga se relame.', gesto: 'relamerse' as const };
		let paso = siguienteGesto([fraseA, fraseB], [fraseB], null, () => 0);
		expect(paso.elegido).toBe(fraseB);
		paso = siguienteGesto([fraseA, fraseB], paso.pendientes, paso.elegido, () => 0);
		expect(paso.elegido).toBe(fraseA);
		paso = siguienteGesto([fraseA, fraseB], paso.pendientes, paso.elegido, () => 0);
		expect(paso.elegido).toBe(fraseB);
	});
});

describe('duración y ritmo de espera', () => {
	it.each([
		'bostezar',
		'perseguirCola',
		'cazarMariposa',
		'hacerseBolita',
		'comerGalleta',
		'bailar',
		'dormitar',
		'bienvenida',
		'estirarse',
		'revolcarse',
		'adormecerse',
		'acostarse',
		'dormirse'
	] as const)('dura 2400 ms %s', (gesto) => {
		expect(duracionDeGesto(gesto)).toBe(2400);
	});

	it('dura 1600 ms los demás gestos', () => {
		expect(duracionDeGesto('cabezada')).toBe(1600);
		expect(duracionDeGesto('maullar')).toBe(1600);
		expect(duracionDeGesto('accesorio')).toBe(1600);
	});

	it('calcula la espera entre 20000 y 29999 ms sin elegir ritmo', () => {
		expect(esperaHastaElProximo(() => 0)).toBe(20000);
		expect(esperaHastaElProximo(() => 0.9999)).toBe(29999);
	});
});

describe('toques y horario', () => {
	it('reconoce cuatro toques en dos segundos y medio', () => {
		const fin = 10000;
		expect(esCosquilla([fin - 2400, fin - 1600, fin - 800, fin], fin)).toBe(true);
		expect(esCosquilla([fin - 2600, fin - 1800, fin - 900, fin], fin)).toBe(false);
		expect(esCosquilla([fin - 1600, fin - 800, fin], fin)).toBe(false);
	});

	it('considera noche de las 22 a las 5:59 locales', () => {
		expect(esDeNoche(new Date(2026, 11, 23, 22, 0).getTime())).toBe(true);
		expect(esDeNoche(new Date(2026, 11, 23, 5, 59).getTime())).toBe(true);
		expect(esDeNoche(new Date(2026, 11, 23, 6, 0).getTime())).toBe(false);
		expect(esDeNoche(new Date(2026, 11, 23, 21, 59).getTime())).toBe(false);
	});
});

describe('situaciones por sección', () => {
	it('encuentra el precio más viejo en días locales', () => {
		const ingredientes = [
			{ nombre: 'Harina', ultimoPrecio: new Date(2026, 10, 13, 12).getTime() },
			{ nombre: 'Azúcar', ultimoPrecio: new Date(2026, 11, 21, 12).getTime() }
		];
		expect(situacionDeIngredientes(ingredientes, ahora)).toEqual({
			cantidad: 2,
			masViejo: { nombre: 'Harina', dias: 40 }
		});
		expect(situacionDeIngredientes([], ahora)).toEqual({ cantidad: 0, masViejo: null });
	});

	it('desempata por el primero al elegir el precio más viejo', () => {
		const fecha = new Date(2026, 11, 21, 12).getTime();
		expect(
			situacionDeIngredientes(
				[
					{ nombre: 'Harina', ultimoPrecio: fecha },
					{ nombre: 'Azúcar', ultimoPrecio: fecha }
				],
				ahora
			)
		).toEqual({ cantidad: 2, masViejo: { nombre: 'Harina', dias: 2 } });
	});

	it('cuenta las recetas sin ingredientes', () => {
		expect(
			situacionDeRecetas([
				{ nombre: 'Galletas', lineas: 0 },
				{ nombre: 'Tarta', lineas: 3 },
				{ nombre: 'Pan', lineas: 0 }
			])
		).toEqual({ cantidad: 3, sinIngredientes: 2 });
	});

	it('elige la mayor ganancia e ignora las nulas y las de cero o menos', () => {
		const mercancias = [
			{ nombre: 'Platos', gananciaCentavos: null },
			{ nombre: 'Tazas', gananciaCentavos: 0 },
			{ nombre: 'Vasos', gananciaCentavos: -100 },
			{ nombre: 'Galletas', gananciaCentavos: 1200 },
			{ nombre: 'Cajas', gananciaCentavos: 2500 }
		];
		expect(situacionDeMercancias(mercancias)).toEqual({
			cantidad: 5,
			masGanancia: { nombre: 'Cajas', gananciaCentavos: 2500 }
		});
		expect(situacionDeMercancias([{ nombre: 'Platos', gananciaCentavos: null }])).toEqual({
			cantidad: 1,
			masGanancia: null
		});
	});
});

describe('próxima entrega y último precio anotado', () => {
	it('elige el pendiente más cercano desde hoy y no cuenta los atrasados', () => {
		const pedidos = [
			{ estado: 'pendiente', fechaEntrega: '2026-12-20', nombreCliente: 'Atrasado', creadoEn: 1 },
			{ estado: 'entregado', fechaEntrega: '2026-12-25', nombreCliente: 'Entregado', creadoEn: 2 },
			{ estado: 'pendiente', fechaEntrega: '2026-12-26', nombreCliente: 'Alba', creadoEn: 3 },
			{ estado: 'pendiente', fechaEntrega: '', nombreCliente: 'Sin fecha', creadoEn: 4 }
		] as const;
		expect(proximaEntrega(pedidos, ahora)).toEqual({ nombre: 'Alba', dias: 3 });
	});

	it('a igual fecha elige el primero que se anotó', () => {
		const pedidos = [
			{ estado: 'pendiente', fechaEntrega: '2026-12-24', nombreCliente: 'Tarde', creadoEn: 200 },
			{ estado: 'pendiente', fechaEntrega: '2026-12-24', nombreCliente: 'Primero', creadoEn: 100 }
		] as const;
		expect(proximaEntrega(pedidos, ahora)).toEqual({ nombre: 'Primero', dias: 1 });
	});

	it('devuelve null sin fechas futuras ni pendientes', () => {
		expect(
			proximaEntrega([{ estado: 'pendiente', fechaEntrega: '', nombreCliente: null }], ahora)
		).toBeNull();
		expect(proximaEntrega([], ahora)).toBeNull();
	});

	it('encuentra el cambio más reciente y cuenta los días locales', () => {
		const cambios = [
			{ nombre: 'Harina', fecha: new Date(2026, 11, 21, 12).getTime() },
			{ nombre: 'Azúcar', fecha: new Date(2026, 11, 22, 12).getTime() }
		];
		expect(ultimoPrecioAnotado(cambios, ahora)).toEqual({ nombre: 'Azúcar', dias: 1 });
		expect(ultimoPrecioAnotado([], ahora)).toBeNull();
	});
});
