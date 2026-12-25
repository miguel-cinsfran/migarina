import { describe, expect, it } from 'vitest';
import { ACCESORIO_DE_SECCION, type SeccionMiga } from '$lib/dominio/miga';
import type { EstadoMascota } from '$lib/dominio/mascota';
import type { Moneda } from '$lib/dominio/tipos';
import { M } from '$lib/mensajes/ui';
import type { EscenaMiga } from './escena';
import {
	escenaDeAjustes,
	escenaDeCompras,
	escenaDeInicio,
	escenaDeIngredientes,
	escenaDeMercancias,
	escenaDePedidos,
	escenaDeRecetas
} from './escena';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };

function estado(cambios: Partial<EstadoMascota> = {}): EstadoMascota {
	return {
		pendientes: 0,
		pasados: 0,
		paraHoy: 0,
		sinFecha: 0,
		proximoDias: null,
		porCobrarCantidad: 0,
		porCobrarCentavos: 0,
		...cambios
	};
}

describe('frases de las escenas de Miga', () => {
	it('trae las frases de inicio y salta cuando hay algo que atender', () => {
		const casos = [
			estado({ pendientes: 1, pasados: 1 }),
			estado({ pendientes: 2, paraHoy: 2 }),
			estado({ porCobrarCantidad: 1, porCobrarCentavos: 500 })
		];
		for (const e of casos) {
			const escena = escenaDeInicio(e, moneda);
			expect(escena.estado).toBe(M.mascota.aviso(e, moneda));
			expect(escena.frases.slice(0, 4)).toEqual(M.miga.secciones.inicio);
			expect(escena.frases[4]).toEqual({
				texto: M.miga.boton(escena.estado!),
				gesto: 'saltar'
			});
		}
	});

	it('cabecea en inicio sin pedidos ni cobros', () => {
		const e = estado();
		const escena = escenaDeInicio(e, moneda);
		expect(escena.frases[4]).toEqual({
			texto: M.miga.boton(escena.estado!),
			gesto: 'cabezada'
		});
	});

	it('anuncia la próxima entrega en pedidos y salta si es hoy o mañana', () => {
		for (const dias of [0, 1]) {
			const proxima = { nombre: 'Alba', dias };
			const escena = escenaDePedidos(proxima);
			expect(escena.estado).toBe(M.miga.pedidos(proxima));
			expect(escena.frases.slice(0, 4)).toEqual(M.miga.secciones.pedidos);
			expect(escena.frases[4]).toEqual({
				texto: M.miga.boton(escena.estado!),
				gesto: 'saltar'
			});
		}
	});

	it('cabecea en pedidos cuando la entrega está más lejos y calla sin datos', () => {
		const proxima = { nombre: null, dias: 3 };
		const escena = escenaDePedidos(proxima);
		expect(escena.estado).toBe(M.miga.pedidos(proxima));
		expect(escena.frases[4]?.gesto).toBe('cabezada');
		const vacia = escenaDePedidos(null);
		expect(vacia.estado).toBeNull();
		expect(vacia.frases).toEqual([
			...M.miga.secciones.pedidos,
			{ texto: M.miga.presentacion, gesto: 'mirarCola' }
		]);
	});

	it('anuncia el último precio anotado en compras y calla sin cambios', () => {
		const ultimo = { nombre: 'Harina', dias: 1 };
		const escena = escenaDeCompras(ultimo);
		expect(escena.estado).toBe(M.miga.compras(ultimo));
		expect(escena.frases.slice(0, 4)).toEqual(M.miga.secciones.compras);
		expect(escena.frases[4]).toEqual({
			texto: M.miga.boton(escena.estado!),
			gesto: 'cabezada'
		});
		const vacia = escenaDeCompras(null);
		expect(vacia.estado).toBeNull();
		expect(vacia.frases).toEqual([
			...M.miga.secciones.compras,
			{ texto: M.miga.presentacion, gesto: 'mirarCola' }
		]);
	});

	it('ordena las frases de la sección, el estado y la presentación', () => {
		const situacion = { cantidad: 1, masViejo: { nombre: 'Harina', dias: 0 } };
		const escena = escenaDeIngredientes(situacion);
		expect(escena.estado).toBe(M.miga.ingredientes(situacion));
		expect(escena.frases).toEqual([
			...M.miga.secciones.ingredientes,
			{ texto: M.miga.boton(M.miga.ingredientes(situacion)), gesto: 'cabezada' },
			{ texto: M.miga.presentacion, gesto: 'mirarCola' }
		]);
	});

	it('deja el estado nulo cuando no hay nada que contar', () => {
		expect(escenaDeIngredientes({ cantidad: 0, masViejo: null }).estado).toBeNull();
		expect(escenaDeMercancias({ cantidad: 0, masGanancia: null }, moneda).estado).toBeNull();
		expect(escenaDeRecetas({ cantidad: 0, sinIngredientes: 0 }).estado).toBeNull();
		expect(escenaDeIngredientes({ cantidad: 0, masViejo: null }).frases.slice(0, 4)).toEqual(
			M.miga.secciones.ingredientes
		);
	});

	it('salta en recetas cuando falta agregar ingredientes', () => {
		const conFaltantes = escenaDeRecetas({ cantidad: 2, sinIngredientes: 1 });
		const completas = escenaDeRecetas({ cantidad: 2, sinIngredientes: 0 });
		expect(conFaltantes.frases[4]?.gesto).toBe('saltar');
		expect(completas.frases[4]?.gesto).toBe('cabezada');
	});
});

describe('accesorio y cierre de cada escena', () => {
	const escenas: Record<SeccionMiga, EscenaMiga> = {
		inicio: escenaDeInicio(estado(), moneda),
		pedidos: escenaDePedidos(null),
		ingredientes: escenaDeIngredientes({
			cantidad: 1,
			masViejo: { nombre: 'Harina', dias: 0 }
		}),
		recetas: escenaDeRecetas({ cantidad: 1, sinIngredientes: 0 }),
		mercancias: escenaDeMercancias({ cantidad: 1, masGanancia: null }, moneda),
		compras: escenaDeCompras(null),
		ajustes: escenaDeAjustes({ ingredientes: 1, recetas: 1, mercancias: 1, pedidos: 1 })
	};

	it('usa el accesorio de cada sección', () => {
		expect(ACCESORIO_DE_SECCION).toEqual({
			inicio: 'ovillo',
			pedidos: 'canasta',
			ingredientes: 'harina',
			recetas: 'cuchara',
			mercancias: 'caja',
			compras: 'caja',
			ajustes: 'ovillo'
		});
		for (const seccion of Object.keys(ACCESORIO_DE_SECCION) as SeccionMiga[]) {
			expect(escenas[seccion].seccion).toBe(seccion);
			expect(escenas[seccion].accesorio).toBe(ACCESORIO_DE_SECCION[seccion]);
			expect(escenas[seccion].frases.slice(0, 4)).toEqual(M.miga.secciones[seccion]);
		}
	});

	it('termina cada escena en la presentación', () => {
		for (const escena of Object.values(escenas)) {
			expect(escena.frases.at(-1)).toEqual({
				texto: M.miga.presentacion,
				gesto: 'mirarCola'
			});
		}
	});
});
